'use strict';

/**
 * Servidor WebSocket ligero RFC 6455 usando únicamente módulos nativos de Node.js.
 * Cero dependencias externas para mantener el entorno 100% offline.
 */

const crypto = require('crypto');
const EventEmitter = require('events');

const WS_MAGIC_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_PAYLOAD_BYTES = 1024 * 1024; // 1 MB límite defensivo

function encodeFrame(opcode, payloadBuffer) {
  const payload = Buffer.isBuffer(payloadBuffer) ? payloadBuffer : Buffer.from(payloadBuffer || '');
  const len = payload.length;

  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  return Buffer.concat([header, payload]);
}

class WSClient extends EventEmitter {
  constructor(socket, req) {
    super();
    this.socket = socket;
    this.req = req;
    this.closed = false;
    this.buffer = Buffer.alloc(0);
    this.fragments = [];
    this.fragmentOpcode = 0;

    socket.setNoDelay(true);

    socket.on('data', (chunk) => this._onData(chunk));
    socket.on('end', () => this._emitClose());
    socket.on('close', () => this._emitClose());
    socket.on('error', () => this._emitClose());
  }

  _emitClose() {
    if (this.closed) return;
    this.closed = true;
    this.buffer = Buffer.alloc(0);
    this.fragments = [];
    this.emit('close');
  }

  _onData(chunk) {
    if (this.closed) return;
    this.buffer = this.buffer.length === 0 ? chunk : Buffer.concat([this.buffer, chunk]);

    while (this.buffer.length >= 2) {
      const b0 = this.buffer[0];
      const b1 = this.buffer[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (this.buffer.length < 4) return;
        payloadLen = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (this.buffer.length < 10) return;
        const bigLen = this.buffer.readBigUInt64BE(2);
        if (bigLen > BigInt(MAX_PAYLOAD_BYTES)) {
          this.close(1009, 'Payload demasiado grande');
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      if (payloadLen > MAX_PAYLOAD_BYTES) {
        this.close(1009, 'Payload demasiado grande');
        return;
      }

      const maskLen = masked ? 4 : 0;
      const totalLen = offset + maskLen + payloadLen;
      if (this.buffer.length < totalLen) return;

      let maskKey = null;
      if (masked) {
        maskKey = this.buffer.subarray(offset, offset + 4);
        offset += 4;
      }

      const payload = Buffer.from(this.buffer.subarray(offset, offset + payloadLen));
      this.buffer = this.buffer.subarray(totalLen);

      if (masked && maskKey) {
        for (let i = 0; i < payload.length; i++) {
          payload[i] ^= maskKey[i & 3];
        }
      }

      // Frames de control
      if (opcode === 0x8) {
        // Close
        try {
          if (!this.socket.destroyed) {
            this.socket.end(encodeFrame(0x8, Buffer.alloc(0)));
          }
        } catch {
          /* noop */
        }
        this._emitClose();
        return;
      }
      if (opcode === 0x9) {
        // Ping -> responder Pong
        if (!this.socket.destroyed && !this.closed) {
          try {
            this.socket.write(encodeFrame(0xA, payload));
          } catch {
            /* noop */
          }
        }
        continue;
      }
      if (opcode === 0xA) {
        // Pong
        continue;
      }

      // Frames de datos (con soporte para fragmentación)
      if (opcode === 0x0) {
        if (this.fragmentOpcode === 0) continue;
        this.fragments.push(payload);
        if (fin) {
          const full = Buffer.concat(this.fragments);
          const msgOpcode = this.fragmentOpcode;
          this.fragments = [];
          this.fragmentOpcode = 0;
          if (msgOpcode === 0x1) {
            this.emit('message', full.toString('utf8'));
          }
        }
      } else if (opcode === 0x1 || opcode === 0x2) {
        if (fin) {
          if (opcode === 0x1) {
            this.emit('message', payload.toString('utf8'));
          }
        } else {
          this.fragmentOpcode = opcode;
          this.fragments = [payload];
        }
      }
    }
  }

  send(data) {
    if (this.closed || this.socket.destroyed || !this.socket.writable) return false;
    const text = typeof data === 'string' ? data : JSON.stringify(data);
    try {
      this.socket.write(encodeFrame(0x1, Buffer.from(text, 'utf8')));
      return true;
    } catch {
      this._emitClose();
      return false;
    }
  }

  close(code = 1000, reason = '') {
    if (this.closed) return;
    try {
      const reasonBuf = Buffer.from(String(reason).slice(0, 100), 'utf8');
      const body = Buffer.allocUnsafe(2 + reasonBuf.length);
      body.writeUInt16BE(code, 0);
      reasonBuf.copy(body, 2);
      if (!this.socket.destroyed) {
        this.socket.end(encodeFrame(0x8, body));
      }
    } catch {
      try {
        this.socket.destroy();
      } catch {
        /* noop */
      }
    }
    this._emitClose();
  }
}

function attachWebSocketServer(httpServer, onConnection, options = {}) {
  const wsPath = options.path || '/ws';

  httpServer.on('upgrade', (req, socket) => {
    const reqUrl = (req.url || '').split('?')[0];
    if (reqUrl !== wsPath) {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    const key = req.headers['sec-websocket-key'];
    const upgrade = String(req.headers.upgrade || '').toLowerCase();
    if (!key || upgrade !== 'websocket') {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    const accept = crypto
      .createHash('sha1')
      .update(key + WS_MAGIC_GUID)
      .digest('base64');

    const headers = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '',
      ''
    ];
    socket.write(headers.join('\r\n'));

    const client = new WSClient(socket, req);
    onConnection(client, req);
  });
}

module.exports = { attachWebSocketServer };

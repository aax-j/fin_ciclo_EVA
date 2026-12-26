param(
    [string]$DocxPath = "C:\Users\Lenovo ThinkPad X13\Universidad\Septimo Semestre\Eva\proyect_fin_ciclo\Informe_Tema7_Aula_Virtual_3D_ABP_Programadores.docx",
    [string]$PageMapOut = "C:\Users\Lenovo ThinkPad X13\Universidad\Septimo Semestre\Eva\proyect_fin_ciclo\evidencias\page_map.json",
    [string]$PdfOut = ""
)

$ErrorActionPreference = "Stop"

# wdActiveEndAdjustedPageNumber = 1, wdActiveEndPageNumber = 3
$wdActiveEndPageNumber = 3

$word = $null
$doc = $null
try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0

    $doc = $word.Documents.Open($DocxPath, $false, $false)
    $doc.Repaginate()
    try { $doc.Fields.Update() | Out-Null } catch {}
    $doc.Repaginate()

    $headings = @()
    $tables = @()
    $figures = @()
    $annexes = @()

    foreach ($p in $doc.Paragraphs) {
        $text = ($p.Range.Text -replace "[\r\n\x07\a]+", "").Trim()
        if ([string]::IsNullOrWhiteSpace($text)) { continue }

        $styleName = ""
        try { $styleName = $p.Style.NameLocal } catch {}

        $page = $p.Range.Information($wdActiveEndPageNumber)

        if ($styleName -match "^(Heading 1|Título 1)$") {
            # Omitir el propio título del índice para el TOC
            if ($text -notmatch "^Índice") {
                $headings += @{ level = 1; title = $text; page = $page }
            }
        }
        elseif ($styleName -match "^(Heading 2|Título 2)$") {
            if ($text -notmatch "^Índice") {
                $headings += @{ level = 2; title = $text; page = $page }
            }
        }
        elseif ($text -match "^Tabla\s+\d+$") {
            $nextP = $p.Next()
            $capTitle = ""
            if ($nextP -ne $null) {
                $capTitle = ($nextP.Range.Text -replace "[\r\n\x07\a]+", "").Trim()
            }
            $tables += @{ label = $text; title = $capTitle; page = $page }
        }
        elseif ($text -match "^Figura\s+\d+$") {
            $nextP = $p.Next()
            $capTitle = ""
            if ($nextP -ne $null) {
                $capTitle = ($nextP.Range.Text -replace "[\r\n\x07\a]+", "").Trim()
            }
            $figures += @{ label = $text; title = $capTitle; page = $page }
        }
    }

    $totalPages = $doc.ComputeStatistics(2) # wdStatisticPages = 2

    $map = @{
        totalPages = $totalPages
        headings = $headings
        tables = $tables
        figures = $figures
    }

    $jsonDir = Split-Path -Parent $PageMapOut
    if (-not (Test-Path $jsonDir)) { New-Item -ItemType Directory -Force -Path $jsonDir | Out-Null }
    $map | ConvertTo-Json -Depth 5 | Set-Content -Path $PageMapOut -Encoding UTF8

    if (-not [string]::IsNullOrWhiteSpace($PdfOut)) {
        $wdExportFormatPDF = 17
        $doc.ExportAsFixedFormat($PdfOut, $wdExportFormatPDF)
        Write-Output "PDF exportado: $PdfOut ($totalPages paginas)"
    } else {
        Write-Output "Page map guardado: $PageMapOut ($totalPages paginas)"
    }
}
finally {
    if ($doc -ne $null) {
        try { $doc.Close($false) } catch {}
        [System.Runtime.Interopservices.Marshal]::ReleaseComObject($doc) | Out-Null
    }
    if ($word -ne $null) {
        try { $word.Quit() } catch {}
        [System.Runtime.Interopservices.Marshal]::ReleaseComObject($word) | Out-Null
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
}

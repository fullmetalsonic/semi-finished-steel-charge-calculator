param(
    [string]$Source = (Join-Path $PSScriptRoot "..\android\app\src\main\res\drawable-nodpi\ic_launcher_bitmap.png"),
    [string]$Destination = (Join-Path $PSScriptRoot "..\desktop\build\icon.ico")
)

Add-Type -AssemblyName System.Drawing

$resolvedSource = [System.IO.Path]::GetFullPath($Source)
$resolvedDestination = [System.IO.Path]::GetFullPath($Destination)
$destinationDirectory = Split-Path -Parent $resolvedDestination

if (-not (Test-Path -LiteralPath $resolvedSource -PathType Leaf)) {
    throw "Windows icon source was not found: $resolvedSource"
}

New-Item -ItemType Directory -Force -Path $destinationDirectory | Out-Null
$sourceImage = [System.Drawing.Image]::FromFile($resolvedSource)
$bitmap = New-Object System.Drawing.Bitmap 256, 256
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$graphics.DrawImage($sourceImage, 0, 0, 256, 256)
$iconHandle = $bitmap.GetHicon()
$icon = [System.Drawing.Icon]::FromHandle($iconHandle)
$stream = [System.IO.File]::Create($resolvedDestination)

try {
    $icon.Save($stream)
} finally {
    $stream.Dispose()
    $icon.Dispose()
    $graphics.Dispose()
    $bitmap.Dispose()
    $sourceImage.Dispose()
}

Write-Output "Windows icon generated: $resolvedDestination"

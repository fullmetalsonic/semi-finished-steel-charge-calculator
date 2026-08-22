param(
    [string]$Root = (Split-Path -Parent $PSScriptRoot)
)

$package = Get-Content -LiteralPath (Join-Path $Root "desktop\package.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$releaseDirectory = Join-Path $Root "release-assets"
$htmlName = "sojae-remaining-calculator-v$($package.version).html"
$html = Join-Path $releaseDirectory $htmlName
$zip = Join-Path $releaseDirectory "sojae-remaining-calculator-v$($package.version)-offline.zip"

if (-not (Test-Path -LiteralPath $html -PathType Leaf)) {
    throw "Standalone HTML was not found: $html"
}

Compress-Archive -LiteralPath $html -DestinationPath $zip -Force
Write-Output "Offline ZIP created: $zip"

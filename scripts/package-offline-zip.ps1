param(
    [string]$Root = (Split-Path -Parent $PSScriptRoot),
    [string]$ReleaseVersion = $env:RELEASE_VERSION
)

$package = Get-Content -LiteralPath (Join-Path $Root "desktop\package.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$version = if ([string]::IsNullOrWhiteSpace($ReleaseVersion)) { $package.version } else { $ReleaseVersion }
if ($version -notmatch '^\d+\.\d+\.\d+$') {
    throw "ReleaseVersion must use the major.minor.patch format."
}
$releaseDirectory = Join-Path $Root "release-assets"
$htmlName = "sojae-remaining-calculator-v$version.html"
$html = Join-Path $releaseDirectory $htmlName
$zip = Join-Path $releaseDirectory "sojae-remaining-calculator-v$version-offline.zip"

if (-not (Test-Path -LiteralPath $html -PathType Leaf)) {
    throw "Standalone HTML was not found: $html"
}

Compress-Archive -LiteralPath $html -DestinationPath $zip -Force
Write-Output "Offline ZIP created: $zip"

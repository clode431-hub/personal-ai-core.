$ErrorActionPreference = "Stop"
$TorrentUrl = $env:CCN_TORRENT_URL
$HttpsUrl = $env:CCN_HTTPS_URL
$Expected = $env:CCN_SHA256
$Output = if ($env:CCN_OUTPUT) { $env:CCN_OUTPUT } else { "ccn-worker-bundle.zip" }
if (-not $Expected -or $Expected -notmatch "^[a-fA-F0-9]{64}$") { throw "Set CCN_SHA256 to trusted 64-character SHA-256." }
if ($TorrentUrl) {
  $Aria = Get-Command aria2c -ErrorAction SilentlyContinue
  if (-not $Aria) { throw "Install aria2 or provide CCN_HTTPS_URL." }
  & $Aria.Source --allow-overwrite=true --seed-time=0 "--out=$Output" $TorrentUrl
  if ($LASTEXITCODE -ne 0) { throw "aria2 download failed." }
} elseif ($HttpsUrl) {
  if (-not $HttpsUrl.StartsWith("https://")) { throw "HTTPS URL required." }
  Invoke-WebRequest -Uri $HttpsUrl -OutFile $Output
} else { throw "Set CCN_TORRENT_URL or CCN_HTTPS_URL." }
$Actual = (Get-FileHash -Algorithm SHA256 $Output).Hash
if ($Actual -ne $Expected.ToUpperInvariant()) { Remove-Item -Force $Output; throw "SHA-256 mismatch; removed." }
Write-Output "Verified bundle: $Output"
Write-Output "Review its contents before extracting or running it."

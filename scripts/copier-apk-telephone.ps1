# Copie un APK dans le dossier « Download » d'un téléphone branché en USB,
# en mode « Transfert de fichiers » (sans débogage USB ni adb).
# Usage (outil PowerShell) :
#   & scripts\copier-apk-telephone.ps1 -Apk <chemin de l'APK> [-Name mesuratemporis-dev.apk] [-Phone <partie du nom>]
# Messages sans accents : PowerShell 5.1 lit ce fichier (UTF-8 sans BOM) en ANSI.
param(
  [Parameter(Mandatory = $true)][string]$Apk,
  [string]$Name = 'mesuratemporis-dev.apk',
  [string]$Phone = ''
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $Apk -PathType Leaf)) { Write-Output "APK introuvable : $Apk"; exit 1 }
$size = (Get-Item -LiteralPath $Apk).Length

# Le nom sur le téléphone est celui du fichier copié : passer par une copie nommée.
$staging = Join-Path ([IO.Path]::GetTempPath()) ("apk-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $staging | Out-Null
$source = Join-Path $staging $Name
Copy-Item -LiteralPath $Apk -Destination $source

function Find-Download($folder) {
  $folder.GetFolder.Items() | Where-Object { $_.Name -eq 'Download' } | Select-Object -First 1
}

$shell = New-Object -ComObject Shell.Application
# 17 : « Ce PC », où Windows range les téléphones en transfert de fichiers.
$target = $null
$seen = $null
foreach ($device in $shell.NameSpace(17).Items()) {
  # Un disque (C:\…) a un chemin de fichier ; un téléphone, non.
  if (-not $device.IsFolder -or $device.Path -match '^[A-Za-z]:\\') { continue }
  if ($Phone -and $device.Name -notlike "*$Phone*") { continue }
  $seen = $device.Name
  foreach ($storage in $device.GetFolder.Items()) {
    if (-not $storage.IsFolder) { continue }
    $download = Find-Download $storage
    if ($download) { $target = @{ Device = $device; Storage = $storage; Download = $download }; break }
  }
  if ($target) { break }
}
if (-not $target) {
  Remove-Item -Recurse -Force $staging
  # Consigne a transmettre telle quelle a la responsable, selon ce que Windows voit.
  $broken = Get-PnpDevice -Class WPD -PresentOnly -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq 'Error' } | Select-Object -First 1
  if ($seen) {
    Write-Output "Telephone $seen vu, sans memoire accessible : le deverrouiller, puis choisir de nouveau Transfert de fichiers dans la notification USB."
  } elseif ($broken) {
    Write-Output "Telephone $($broken.FriendlyName) vu par Windows mais en erreur (connexion USB non demarree) : debrancher le cable, le rebrancher (si possible sur un autre port), deverrouiller le telephone et choisir Transfert de fichiers."
  } else {
    Write-Output "Aucun telephone en transfert de fichiers : brancher le cable, deverrouiller le telephone et choisir Transfert de fichiers dans la notification USB."
  }
  exit 1
}

Write-Output "Copie vers $($target.Device.Name) > $($target.Storage.Name) > Download\$Name ($size octets)"
# Option 16 : répondre « Oui » à un éventuel remplacement. La copie est
# asynchrone : attendre que le fichier ait sa taille complète avant de finir.
$target.Download.GetFolder.CopyHere($source, 16)
for ($i = 0; $i -lt 150; $i++) {
  Start-Sleep -Seconds 2
  $copied = $target.Download.GetFolder.Items() | Where-Object { $_.Name -eq $Name -or $_.Name -eq [IO.Path]::GetFileNameWithoutExtension($Name) } | Select-Object -First 1
  if ($copied -and [int64]$copied.ExtendedProperty('Size') -eq $size) {
    Remove-Item -Recurse -Force $staging
    Write-Output "Copie terminee."
    exit 0
  }
}
Write-Output "Copie non confirmee au bout de 5 minutes (copie temporaire gardee dans $staging)."
exit 1

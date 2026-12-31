param(
    [Parameter(Mandatory=$true)]
    [string]$PrinterName,
    [Parameter(Mandatory=$true)]
    [string]$FilePath
)

Get-Content -LiteralPath $FilePath -Encoding UTF8 | Out-Printer -Name $PrinterName

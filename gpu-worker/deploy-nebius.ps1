param(
  [Parameter(Mandatory = $true)][string]$ProjectId,
  [string]$Tag = "latest",
  [string]$Platform = "gpu-l40s-a",
  [string]$Preset = "1gpu-8vcpu-32gb"
)

$Image = "cr.nebius.cloud/$ProjectId/blueprint-auditor-gpu:$Tag"
Write-Host "Building $Image ..."
docker build -t $Image "$PSScriptRoot"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Pushing $Image ..."
docker push $Image
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Submitting Nebius Serverless AI Job ..."
nebius ai job create `
  --name "blueprint-auditor-eval" `
  --image $Image `
  --container-command python3 `
  --args "eval_harness.py --output /tmp/benchmark_report.json" `
  --platform $Platform `
  --preset $Preset `
  --timeout 15m

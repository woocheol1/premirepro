param(
  [Parameter(Mandatory = $true)]
  [string] $StatePath,

  [Parameter(Mandatory = $true)]
  [string] $ActionPath,

  [Parameter(Mandatory = $true)]
  [string] $RequestId,

  [string] $DiagnosticsPath = "",

  [int] $X = 120,
  [int] $Y = 120
)

$ErrorActionPreference = "SilentlyContinue"

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$stateRequestId = $RequestId

function Write-Diagnostic {
  param(
    [string] $Stage,
    [string] $Message = ""
  )
  if ([string]::IsNullOrWhiteSpace($DiagnosticsPath)) {
    return
  }
  try {
    $shownAt = ""
    if (Test-Path -LiteralPath $DiagnosticsPath) {
      try {
        $previousText = [System.IO.File]::ReadAllText($DiagnosticsPath, [System.Text.Encoding]::UTF8)
        if (![string]::IsNullOrWhiteSpace($previousText)) {
          $previous = $previousText | ConvertFrom-Json
          if ($previous.shownAt) {
            $shownAt = [string]$previous.shownAt
          }
        }
      } catch {}
    }
    if ($Stage -eq "shown") {
      $shownAt = [DateTime]::UtcNow.ToString("o")
    }
    $payload = [ordered]@{
      requestId = $stateRequestId
      stage = $Stage
      message = $Message
      updatedAt = [DateTime]::UtcNow.ToString("o")
      shownAt = $shownAt
      processId = $PID
      x = $X
      y = $Y
    }
    $directory = [System.IO.Path]::GetDirectoryName($DiagnosticsPath)
    if ($directory -and !(Test-Path -LiteralPath $directory)) {
      [System.IO.Directory]::CreateDirectory($directory) | Out-Null
    }
    $json = $payload | ConvertTo-Json -Depth 8 -Compress
    [System.IO.File]::WriteAllText($DiagnosticsPath, $json, $utf8NoBom)
  } catch {}
}

Write-Diagnostic "starting"

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$effects = @()
$lastUpdatedAt = ""
$lastApplyActionId = ""
$closeAfterApply = $true
$selectedFavorite = $false

function Read-State {
  if (!(Test-Path -LiteralPath $StatePath)) {
    return $null
  }
  try {
    $text = [System.IO.File]::ReadAllText($StatePath, [System.Text.Encoding]::UTF8)
    if ([string]::IsNullOrWhiteSpace($text)) {
      return $null
    }
    return $text | ConvertFrom-Json
  } catch {
    Write-Diagnostic "stateReadFailed" $_.Exception.Message
    return $null
  }
}

function Write-Action {
  param(
    [string] $Action,
    [object] $Effect = $null,
    [object] $Value = $null
  )
  $payload = [ordered]@{
    actionId = ([guid]::NewGuid().ToString("N"))
    requestId = $stateRequestId
    action = $Action
    effect = $Effect
    value = $Value
    createdAt = [DateTime]::UtcNow.ToString("o")
  }
  try {
    $directory = [System.IO.Path]::GetDirectoryName($ActionPath)
    if ($directory -and !(Test-Path -LiteralPath $directory)) {
      [System.IO.Directory]::CreateDirectory($directory) | Out-Null
    }
    $json = $payload | ConvertTo-Json -Depth 24 -Compress
    [System.IO.File]::WriteAllText($ActionPath, $json, $utf8NoBom)
  } catch {}
}

function Search-Matches {
  param([object] $Effect, [string] $Query)
  if ([string]::IsNullOrWhiteSpace($Query)) {
    return $true
  }
  $haystack = @(
    $Effect.name,
    $Effect.category,
    $Effect.effectType,
    $Effect.itemType,
    $Effect.matchText,
    $Effect.source
  ) -join " "
  return $haystack.ToLowerInvariant().Contains($Query.ToLowerInvariant())
}

[System.Windows.Forms.Application]::EnableVisualStyles()

$form = New-Object System.Windows.Forms.Form
$form.Text = "TF agent Effects"
$form.Width = 740
$form.Height = 760
$form.MinimumSize = New-Object System.Drawing.Size(620, 620)
$form.StartPosition = "Manual"
$form.FormBorderStyle = "FixedSingle"
$form.MaximizeBox = $false
$form.TopMost = $true
$form.KeyPreview = $true
$form.BackColor = [System.Drawing.Color]::FromArgb(17, 19, 21)
$form.ForeColor = [System.Drawing.Color]::White

$screen = [System.Windows.Forms.Screen]::FromPoint((New-Object System.Drawing.Point($X, $Y))).WorkingArea
$left = [Math]::Min([Math]::Max($screen.Left + 8, $X + 14), $screen.Right - $form.Width - 8)
$top = [Math]::Min([Math]::Max($screen.Top + 8, $Y + 14), $screen.Bottom - $form.Height - 8)
$form.Location = New-Object System.Drawing.Point($left, $top)

$font = New-Object System.Drawing.Font("Segoe UI", 9)
$headerFont = New-Object System.Drawing.Font("Segoe UI Semibold", 9)
$form.Font = $font

$colorBg = [System.Drawing.Color]::FromArgb(17, 19, 21)
$colorSurface = [System.Drawing.Color]::FromArgb(24, 27, 31)
$colorRowAlt = [System.Drawing.Color]::FromArgb(21, 24, 28)
$colorHeader = [System.Drawing.Color]::FromArgb(32, 38, 44)
$colorSelected = [System.Drawing.Color]::FromArgb(35, 42, 48)
$colorText = [System.Drawing.Color]::FromArgb(242, 244, 246)
$colorMuted = [System.Drawing.Color]::FromArgb(174, 182, 191)
$colorDisabled = [System.Drawing.Color]::FromArgb(129, 139, 150)
$colorBorder = [System.Drawing.Color]::FromArgb(45, 53, 61)
$colorAccent = [System.Drawing.Color]::FromArgb(124, 199, 255)
$colorWarning = [System.Drawing.Color]::FromArgb(214, 168, 79)
$colorDanger = [System.Drawing.Color]::FromArgb(255, 139, 139)
$colorSuccess = [System.Drawing.Color]::FromArgb(112, 221, 151)

$brushHeader = New-Object System.Drawing.SolidBrush($colorHeader)
$brushSelected = New-Object System.Drawing.SolidBrush($colorSelected)
$brushSurface = New-Object System.Drawing.SolidBrush($colorSurface)
$brushRowAlt = New-Object System.Drawing.SolidBrush($colorRowAlt)
$brushAccent = New-Object System.Drawing.SolidBrush($colorAccent)
$penBorder = New-Object System.Drawing.Pen($colorBorder)
$textFlags = [System.Windows.Forms.TextFormatFlags]::Left -bor [System.Windows.Forms.TextFormatFlags]::VerticalCenter -bor [System.Windows.Forms.TextFormatFlags]::EndEllipsis -bor [System.Windows.Forms.TextFormatFlags]::NoPrefix

$searchBox = New-Object System.Windows.Forms.TextBox
$searchBox.Left = 14
$searchBox.Top = 14
$searchBox.Width = 530
$searchBox.Height = 30
$searchBox.BorderStyle = "FixedSingle"
$searchBox.BackColor = $colorSurface
$searchBox.ForeColor = $colorText

$shortcutLabel = New-Object System.Windows.Forms.Label
$shortcutLabel.Left = 558
$shortcutLabel.Top = 17
$shortcutLabel.Width = 154
$shortcutLabel.Height = 22
$shortcutLabel.Text = "ALT + ENTER"
$shortcutLabel.TextAlign = "MiddleCenter"
$shortcutLabel.BackColor = $colorHeader
$shortcutLabel.ForeColor = $colorAccent

$listView = New-Object System.Windows.Forms.ListView
$listView.Left = 14
$listView.Top = 56
$listView.Width = 698
$listView.Height = 540
$listView.View = "Details"
$listView.FullRowSelect = $true
$listView.HideSelection = $false
$listView.MultiSelect = $false
$listView.BackColor = [System.Drawing.Color]::FromArgb(24, 27, 31)
$listView.ForeColor = $colorText
$listView.BorderStyle = "None"
$listView.OwnerDraw = $true
$listView.HeaderStyle = "Nonclickable"
$listView.Columns.Add("Effect", 318) | Out-Null
$listView.Columns.Add("Category", 176) | Out-Null
$listView.Columns.Add("Type", 120) | Out-Null
$listView.Columns.Add("Favorite", 82) | Out-Null
try {
  $listView.GetType().GetProperty("DoubleBuffered", [System.Reflection.BindingFlags] "Instance,NonPublic").SetValue($listView, $true, $null)
} catch {}

function Draw-Effect-Cell {
  param(
    [System.Drawing.Graphics] $Graphics,
    [System.Drawing.Rectangle] $Bounds,
    [string] $Text,
    [System.Drawing.Color] $Color,
    [System.Drawing.Font] $CellFont
  )
  $rect = New-Object System.Drawing.Rectangle(($Bounds.Left + 9), ($Bounds.Top + 1), ([Math]::Max(4, $Bounds.Width - 14)), ([Math]::Max(4, $Bounds.Height - 2)))
  [System.Windows.Forms.TextRenderer]::DrawText($Graphics, $Text, $CellFont, $rect, $Color, $textFlags)
}

$listView.Add_DrawColumnHeader({
  param($sender, $event)
  $event.Graphics.FillRectangle($brushHeader, $event.Bounds)
  Draw-Effect-Cell $event.Graphics $event.Bounds $event.Header.Text $colorMuted $headerFont
  $event.Graphics.DrawLine($penBorder, $event.Bounds.Left, ($event.Bounds.Bottom - 1), $event.Bounds.Right, ($event.Bounds.Bottom - 1))
  if ($event.ColumnIndex -lt ($listView.Columns.Count - 1)) {
    $event.Graphics.DrawLine($penBorder, ($event.Bounds.Right - 1), ($event.Bounds.Top + 5), ($event.Bounds.Right - 1), ($event.Bounds.Bottom - 5))
  }
})

$listView.Add_DrawSubItem({
  param($sender, $event)
  $effect = $event.Item.Tag
  $isSelected = (($event.ItemState -band [System.Windows.Forms.ListViewItemStates]::Selected) -ne 0)
  $isFavorite = ($null -ne $effect -and [bool]$effect.favorite)
  $isManual = ($null -ne $effect -and !(Effect-Apply-Supported $effect))
  $brush = $brushSurface
  $cellColor = $colorText
  if ($isSelected) {
    $brush = $brushSelected
  } elseif (($event.ItemIndex % 2) -eq 1) {
    $brush = $brushRowAlt
  }
  $event.Graphics.FillRectangle($brush, $event.Bounds)
  if ($event.ColumnIndex -eq 0 -and $isSelected) {
    $event.Graphics.FillRectangle($brushAccent, $event.Bounds.Left, ($event.Bounds.Top + 4), 3, ([Math]::Max(4, $event.Bounds.Height - 8)))
  }
  if ($event.ColumnIndex -eq 1) {
    $cellColor = $colorMuted
  } elseif ($event.ColumnIndex -eq 2) {
    $cellColor = $(if ($isManual) { $colorWarning } else { $colorMuted })
  } elseif ($event.ColumnIndex -eq 3) {
    $cellColor = $(if ($isFavorite) { $colorAccent } else { $colorDisabled })
  }
  Draw-Effect-Cell $event.Graphics $event.Bounds $event.SubItem.Text $cellColor $font
})

$statusLabel = New-Object System.Windows.Forms.Label
$statusLabel.Left = 14
$statusLabel.Top = 606
$statusLabel.Width = 698
$statusLabel.Height = 26
$statusLabel.ForeColor = $colorMuted
$statusLabel.Text = "Premiere effects loading..."

$applyButton = New-Object System.Windows.Forms.Button
$applyButton.Left = 14
$applyButton.Top = 642
$applyButton.Width = 184
$applyButton.Height = 34
$applyButton.Text = "Apply"
$applyButton.BackColor = [System.Drawing.Color]::FromArgb(32, 72, 96)
$applyButton.ForeColor = $colorText
$applyButton.FlatStyle = "Flat"
$applyButton.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(74, 111, 138)

$favoriteButton = New-Object System.Windows.Forms.Button
$favoriteButton.Left = 212
$favoriteButton.Top = 642
$favoriteButton.Width = 150
$favoriteButton.Height = 34
$favoriteButton.Text = "Favorite"
$favoriteButton.BackColor = $colorHeader
$favoriteButton.ForeColor = $colorText
$favoriteButton.FlatStyle = "Flat"
$favoriteButton.FlatAppearance.BorderColor = $colorBorder

$closeAfterCheck = New-Object System.Windows.Forms.CheckBox
$closeAfterCheck.Left = 376
$closeAfterCheck.Top = 648
$closeAfterCheck.Width = 210
$closeAfterCheck.Height = 24
$closeAfterCheck.Text = "Close after apply"
$closeAfterCheck.Checked = $true
$closeAfterCheck.ForeColor = $colorText
$closeAfterCheck.BackColor = $form.BackColor

$hintLabel = New-Object System.Windows.Forms.Label
$hintLabel.Left = 14
$hintLabel.Top = 686
$hintLabel.Width = 698
$hintLabel.Height = 22
$hintLabel.Text = "Up/Down Navigate    Enter Apply    Esc Close"
$hintLabel.ForeColor = $colorDisabled

$form.Controls.AddRange(@($searchBox, $shortcutLabel, $listView, $statusLabel, $applyButton, $favoriteButton, $closeAfterCheck, $hintLabel))
Write-Diagnostic "controlsCreated"

function Selected-Effect {
  if ($listView.SelectedItems.Count -lt 1) {
    return $null
  }
  return $listView.SelectedItems[0].Tag
}

function Effect-Apply-Supported {
  param([object] $Effect)
  if ($null -eq $Effect) {
    return $false
  }
  return !($Effect.applySupported -eq $false)
}

function Preset-Unsupported-Message {
  param([object] $Effect)
  $name = "This preset"
  if ($null -ne $Effect -and $Effect.name) {
    $name = [string]$Effect.name
  }
  return $name + " preset cannot be applied directly from the current Premiere CEP/QE API. Apply it manually from Effects > Presets."
}

function Update-Favorite-Button {
  $effect = Selected-Effect
  if ($null -eq $effect) {
    $favoriteButton.Text = "Favorite"
    $favoriteButton.Enabled = $false
    return
  }
  $favoriteButton.Enabled = $true
  $selectedFavorite = [bool]$effect.favorite
  if ($selectedFavorite) {
    $favoriteButton.Text = "Remove"
  } else {
    $favoriteButton.Text = "Favorite"
  }
}

function Render-List {
  $query = $searchBox.Text
  $selectedKey = $null
  if ($listView.SelectedItems.Count -gt 0) {
    $selectedKey = $listView.SelectedItems[0].Tag.favoriteKey
  }
  $listView.BeginUpdate()
  $listView.Items.Clear()
  foreach ($effect in $effects) {
    if (!(Search-Matches $effect $query)) {
      continue
    }
    $item = New-Object System.Windows.Forms.ListViewItem($effect.name)
    $item.SubItems.Add($effect.category) | Out-Null
    $item.SubItems.Add(($effect.itemType + " / " + $effect.effectType)) | Out-Null
    $item.SubItems.Add($(if ($effect.favorite) { "Yes" } else { "" })) | Out-Null
    $item.Tag = $effect
    if ($effect.favorite) {
      $item.BackColor = [System.Drawing.Color]::FromArgb(43, 36, 23)
    }
    $listView.Items.Add($item) | Out-Null
    if ($selectedKey -and $effect.favoriteKey -eq $selectedKey) {
      $item.Selected = $true
    }
  }
  if ($listView.Items.Count -gt 0 -and $listView.SelectedItems.Count -eq 0) {
    $listView.Items[0].Selected = $true
  }
  $listView.EndUpdate()
  $applyButton.Enabled = ($listView.SelectedItems.Count -gt 0 -and (Effect-Apply-Supported (Selected-Effect)))
  if ($listView.SelectedItems.Count -gt 0 -and !(Effect-Apply-Supported (Selected-Effect))) {
    $applyButton.Text = "Manual"
  } else {
    $applyButton.Text = "Apply"
  }
  Update-Favorite-Button
}

function Load-State-Into-Ui {
  $state = Read-State
  if ($null -eq $state) {
    return
  }
  if ($state.updatedAt -eq $lastUpdatedAt) {
    return
  }
  $script:lastUpdatedAt = $state.updatedAt
  if ($state.requestId) {
    $script:stateRequestId = $state.requestId
  }
  $script:effects = @($state.effects)
  $script:closeAfterApply = [bool]$state.closeAfterApply
  $closeAfterCheck.Checked = $script:closeAfterApply
  if ($state.statusMessage) {
    $statusLabel.Text = [string]$state.statusMessage
    if ($state.statusKind -eq "error") {
      $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(255, 139, 139)
    } elseif ($state.statusKind -eq "success") {
      $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(112, 221, 151)
    } else {
      $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(174, 182, 191)
    }
  }
  Render-List
  if ($state.lastApplyResult -and $state.lastApplyResult.actionId -and $state.lastApplyResult.actionId -ne $lastApplyActionId) {
    $script:lastApplyActionId = $state.lastApplyResult.actionId
    if ($state.lastApplyResult.ok -and $closeAfterCheck.Checked) {
      $form.Close()
    }
  }
}

function Apply-Selected {
  $effect = Selected-Effect
  if ($null -eq $effect) {
    $statusLabel.Text = "Select an effect first."
    return
  }
  if (!(Effect-Apply-Supported $effect)) {
    $statusLabel.Text = Preset-Unsupported-Message $effect
    return
  }
  $statusLabel.Text = "Applying " + $effect.name + "..."
  Write-Action "apply" $effect $null
}

$searchBox.Add_TextChanged({ Render-List })
$listView.Add_SelectedIndexChanged({ Update-Favorite-Button })
$listView.Add_DoubleClick({ Apply-Selected })
$applyButton.Add_Click({ Apply-Selected })
$favoriteButton.Add_Click({
  $effect = Selected-Effect
  if ($null -ne $effect) {
    Write-Action "toggleFavorite" $effect $null
  }
})
$closeAfterCheck.Add_CheckedChanged({
  Write-Action "setCloseAfterApply" $null ([bool]$closeAfterCheck.Checked)
})
$form.Add_KeyDown({
  param($sender, $event)
  if ($event.KeyCode -eq [System.Windows.Forms.Keys]::Escape) {
    $form.Close()
  } elseif ($event.KeyCode -eq [System.Windows.Forms.Keys]::Enter) {
    Apply-Selected
    $event.Handled = $true
  }
})
$searchBox.Add_KeyDown({
  param($sender, $event)
  if ($event.KeyCode -eq [System.Windows.Forms.Keys]::Down -and $listView.Items.Count -gt 0) {
    $listView.Focus()
    $listView.Items[0].Selected = $true
  }
})
$form.Add_Shown({
  Write-Diagnostic "shown"
  $form.Activate()
  $searchBox.Focus()
})
$form.Add_FormClosed({
  Write-Diagnostic "closed"
})

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 220
$timer.Add_Tick({ Load-State-Into-Ui })
$timer.Start()

Write-Diagnostic "running"
Load-State-Into-Ui
$searchBox.Focus()
[System.Windows.Forms.Application]::Run($form)
Write-Diagnostic "closed"

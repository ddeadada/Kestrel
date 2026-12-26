Unicode true
RequestExecutionLevel user
!include "..\dist-clean\version.nsh"
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "x64.nsh"
!include "LogicLib.nsh"
!define APP "Kestrel"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Kestrel"
Name "${APP}"
OutFile "..\dist-clean\Kestrel-Setup-${VERSION}-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Kestrel"
BrandingText "Kestrel  ·  ${VERSION}"
SetCompressor /SOLID lzma
SetCompressorDictSize 32
SetDatablockOptimize on
ShowInstDetails nevershow
ShowUninstDetails nevershow
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1049 "ProductName" "Kestrel"
VIAddVersionKey /LANG=1049 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1049 "FileDescription" "Установка Kestrel"
VIAddVersionKey /LANG=1049 "FileVersion" "${VERSION}.0"
VIAddVersionKey /LANG=1049 "LegalCopyright" "Kestrel"
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Установка Kestrel"
!define MUI_WELCOMEPAGE_TEXT "Чат с ИИ, поиск в сети и редактор кода.$\r$\n$\r$\nПриложение установится для текущего пользователя Windows. Ярлыки появятся на рабочем столе и в меню «Пуск».$\r$\n$\r$\nПеред обновлением закройте Kestrel. Подключения и история сохранятся."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Kestrel.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Открыть Kestrel"
!define MUI_FINISHPAGE_TITLE "Kestrel установлен"
!define MUI_FINISHPAGE_TEXT "Откройте раздел «API-ключи» и подключите свой сервис. Справку можно открыть клавишей F1."
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Russian"

Var extract
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Нужна 64-разрядная версия Windows." /SD IDOK
    Abort
  ${EndIf}
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/EXTRACT" $R1
  ${IfNot} ${Errors}
    StrCpy $extract "yes"
    StrCpy $INSTDIR "$EXEDIR\Kestrel-Extracted"
    IfFileExists "$INSTDIR\*.*" 0 +2
    Abort
  ${Else}
    StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Kestrel"
    IfFileExists "$INSTDIR\Kestrel.exe" 0 ready
    IfFileExists "$INSTDIR\Uninstall.exe" ready 0
    MessageBox MB_ICONSTOP "Папка уже занята другой копией Kestrel." /SD IDOK
    Abort
  ${EndIf}
  ready:
FunctionEnd

Section "Kestrel"
  SetShellVarContext current
  SetOverwrite on
  SetOutPath "$INSTDIR"
  !include "..\dist-clean\kestrel-payload.nsh"
  ${If} $extract == "yes"
    Goto finished
  ${EndIf}
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\Kestrel.lnk" "$INSTDIR\Kestrel.exe"
  CreateShortcut "$SMPROGRAMS\Kestrel.lnk" "$INSTDIR\Kestrel.exe"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "Kestrel"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\Kestrel.exe"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${UNKEY}" "EstimatedSize" ${APP_KB}
  finished:
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  StrCmp $INSTDIR "$LOCALAPPDATA\Programs\Kestrel" +2 0
  Abort
  ClearErrors
  Delete "$INSTDIR\Kestrel.exe"
  IfErrors 0 +3
  MessageBox MB_ICONSTOP "Закройте Kestrel и повторите удаление." /SD IDOK
  Abort
  !include "..\dist-clean\kestrel-remove.nsh"
  Delete "$DESKTOP\Kestrel.lnk"
  Delete "$SMPROGRAMS\Kestrel.lnk"
  DeleteRegKey HKCU "${UNKEY}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd

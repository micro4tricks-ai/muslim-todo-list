; The program was installed under another name up to 1.0.5. Its copy goes before this one is written, so
; there is one program and not two. What the person has in it stays: the uninstaller keeps the data folder
; (named after the identifier, not the name) unless told /DELETEAPPDATA. "Start with the computer" moves too.
!define OLD_NAME "Muslim Activity"
!define OLD_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${OLD_NAME}"
!define RUN_KEY "Software\Microsoft\Windows\CurrentVersion\Run"
Var OldDir
Var OldAuto

!macro NSIS_HOOK_PREINSTALL
  ReadRegStr $OldAuto HKCU "${RUN_KEY}" "${OLD_NAME}"
  ReadRegStr $OldDir HKCU "${OLD_KEY}" "UninstallString"
  ${If} $OldDir != ""
    StrCpy $OldDir "$LOCALAPPDATA\${OLD_NAME}"
    ${If} ${FileExists} "$OldDir\uninstall.exe"
      ; _? makes it run in place, so ExecWait really waits for it
      ExecWait '"$OldDir\uninstall.exe" /S _?=$OldDir'
      Delete "$OldDir\uninstall.exe"
      RMDir "$OldDir"
    ${EndIf}
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ${If} $OldAuto != ""
    WriteRegStr HKCU "${RUN_KEY}" "${PRODUCTNAME}" '"$INSTDIR\${MAINBINARYNAME}.exe" --hidden'
  ${EndIf}
!macroend

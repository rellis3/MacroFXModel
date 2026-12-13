' Runs a batch file with NO console window and waits for it to finish, so Task Scheduler still sees the real exit code and "do not start a new instance" still works.
' Used by the MacroFX scheduled tasks (CogLegs refresh, ReleaseReaction live): wscript.exe //B //Nologo run_hidden.vbs "<path to .bat>" [arguments for the batch]
' Any arguments after the batch are passed to it (2026-12-12: run_podcast.bat <show>). cmd /c ""<bat>" args" keeps a path with spaces whole.
Set sh = CreateObject("WScript.Shell")
If WScript.Arguments.Count < 1 Then WScript.Quit 2
extra = ""
For i = 1 To WScript.Arguments.Count - 1
  extra = extra & " " & WScript.Arguments(i)
Next
WScript.Quit sh.Run("cmd.exe /c """"" & WScript.Arguments(0) & """" & extra & """", 0, True)

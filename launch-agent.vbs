Set shell = CreateObject("WScript.Shell")
currentDir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
command = """" & currentDir & "\node_modules\electron\dist\electron.exe"" """ & currentDir & """"
shell.Run command, 0, False

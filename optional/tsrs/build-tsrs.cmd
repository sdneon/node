@echo off
rem Builds the tsrs edition of Node.JS+ as out\Release\node-tsrs.exe, next to the plain out\Release\node.exe.
rem Usage (Visual Studio x64 developer prompt, msbuild on PATH, after a normal build of this tree):
rem     optional\tsrs\build-tsrs.cmd
rem Steps: splice tsrs into lib\internal\modules\cjs\loader.js, incremental msbuild of node, copy node.exe to
rem node-tsrs.exe, restore the original loader.js, incremental msbuild again so node.exe is plain once more.
rem Set NOREBUILD=1 to skip the second build (node.exe then stays the tsrs edition until the next build).
rem Set TSRS_AFFINITY=<hex mask> to pin the builds to some CPUs (they always run at below-normal priority, with fresh msbuild
rem worker processes: /nodeReuse:false, so no idle normal-priority worker from an earlier build is picked up).
setlocal
set "KIT=%~dp0"
pushd "%KIT%..\.."
set "TREE=%CD%"
set "LOADER=%TREE%\lib\internal\modules\cjs\loader.js"
set "RC=1"
if not exist "%TREE%\node.sln" (echo build-tsrs: node.sln not found - run vcbuild once first & goto end)
if not exist "%TREE%\out\Release\node.exe" (echo build-tsrs: build plain Node.JS+ first & goto end)
findstr /c:"// TSRS-BEGIN" "%LOADER%" >nul && (echo build-tsrs: loader.js is already spliced - restore the original first & goto end)
copy /y "%LOADER%" "%LOADER%.plain" >nul || goto end
copy /y "%TREE%\out\Release\node.exe" "%TEMP%\node-tsrs-splicer.exe" >nul || goto restore
"%TEMP%\node-tsrs-splicer.exe" "%KIT%make-splice.cjs" "%LOADER%" "%KIT%tsrs_transpile.wasm" || goto restore
del "%TEMP%\node-tsrs-splicer.exe"
call :build || goto restore
copy /y "%TREE%\out\Release\node.exe" "%TREE%\out\Release\node-tsrs.exe" >nul || goto restore
echo build-tsrs: wrote out\Release\node-tsrs.exe
set "RC=0"
:restore
copy /y "%LOADER%.plain" "%LOADER%" >nul && del "%LOADER%.plain"
rem A copied-back file keeps its old timestamp; touch it so msbuild rebuilds node.exe from it.
copy /b "%LOADER%"+,, "%LOADER%" >nul
if exist "%TEMP%\node-tsrs-splicer.exe" del "%TEMP%\node-tsrs-splicer.exe"
if defined NOREBUILD goto end
echo build-tsrs: rebuilding the plain node.exe
call :build || set "RC=1"
:end
popd
exit /b %RC%

:build
if defined TSRS_AFFINITY (
  start /b /belownormal /affinity %TSRS_AFFINITY% /wait "" msbuild node.sln /m /t:node /p:Configuration=Release /p:Platform=x64 /nodeReuse:false /verbosity:minimal /nologo
) else (
  start /b /belownormal /wait "" msbuild node.sln /m /t:node /p:Configuration=Release /p:Platform=x64 /nodeReuse:false /verbosity:minimal /nologo
)
exit /b %ERRORLEVEL%

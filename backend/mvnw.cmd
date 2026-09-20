@REM ----------------------------------------------------------------------------
@REM Licensed to the Apache Software Foundation (ASF) under one
@REM or more contributor license agreements.  See the NOTICE file
@REM distributed with this work for additional information
@REM regarding copyright ownership.  The ASF licenses this file
@REM to you under the Apache License, Version 2.0 (the
@REM "License"); you may not use this file except in compliance
@REM with the License.  You may obtain a copy of the License at
@REM
@REM    http://www.apache.org/licenses/LICENSE-2.0
@REM
@REM Unless required by applicable law or agreed to in writing,
@REM software distributed under the License is distributed on an
@REM "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
@REM KIND, either express or implied.  See the License for the
@REM specific language governing permissions and limitations
@REM under the License.
@REM Apache Maven Wrapper startup batch script, version 3.3.2
@REM ----------------------------------------------------------------------------

@echo off
setlocal EnableExtensions EnableDelayedExpansion

@REM ==== Java command detection (JAVA_HOME or PATH) ====
if not "%JAVA_HOME%"=="" (
    set "JAVACMD=%JAVA_HOME%\bin\java.exe"
) else (
    for %%i in (java.exe) do set "JAVACMD=%%~$PATH:i"
)

if not exist "!JAVACMD!" (
    echo. 1>&2
    echo Error: JAVA_HOME is not set and no 'java' command could be found in your PATH. 1>&2
    echo Please set the JAVA_HOME variable to your JDK 17 installation directory. 1>&2
    echo. 1>&2
    exit /B 1
)

@REM ==== Locate project root and wrapper JAR ====
set "PROJECT_DIR=%~dp0"
if "%PROJECT_DIR:~-1%"=="\" set "PROJECT_DIR=%PROJECT_DIR:~0,-1%"

set "WRAPPER_JAR=%PROJECT_DIR%\.mvn\wrapper\maven-wrapper.jar"

if not exist "%WRAPPER_JAR%" (
    echo. 1>&2
    echo Error: maven-wrapper.jar not found at %WRAPPER_JAR% 1>&2
    echo. 1>&2
    exit /B 1
)

@REM ==== Launch Maven Wrapper ====
"!JAVACMD!" ^
    -classpath "%WRAPPER_JAR%" ^
    "-Dmaven.multiModuleProjectDirectory=%PROJECT_DIR%" ^
    org.apache.maven.wrapper.MavenWrapperMain %*

exit /B %ERRORLEVEL%

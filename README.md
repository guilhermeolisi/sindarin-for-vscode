# sindarin-lang

[![Version](https://img.shields.io/visual-studio-marketplace/v/sindarincorp.sindarin-lang?color=orange&label=Marketplace)](https://marketplace.visualstudio.com/items?itemName=sindarincorp.sindarin-lang)
[![Installs](https://img.shields.io/visual-studio-marketplace/i/sindarincorp.sindarin-lang?color=orange)](https://marketplace.visualstudio.com/items?itemName=sindarincorp.sindarin-lang)
[![Downloads](https://img.shields.io/visual-studio-marketplace/d/sindarincorp.sindarin-lang?color=orange)](https://marketplace.visualstudio.com/items?itemName=sindarincorp.sindarin-lang)

[Sindarin](https://github.com/guilhermeolisi/sindarin-for-vscode) for [VS Code](https://code.visualstudio.com/)

Sindarin for Visual Studio Code is an extension that includes some features to make the Sindarin program easier to use with this powerful text editor.

Sindarin is a crystal diffraction calculation program that uses a Sindarin inscription to define theoretical diffraction models. The inscription is designed to be simple and flexible.

**This extension is still a beta version**

## Features of Sindarin for VS Code

The extension provides syntax highlighting for Sindarin inscriptions. VS Code automatically selects the Sindarin language mode when a `.sin` file opens in the editor. You can also select the language mode manually in the status bar.

![Sindarin inscription highlighting](https://github.com/guilhermeolisi/sindarin-for-vscode/blob/master/resources/SindarinCodeHighlithing.png?raw=true)

![Sindarin Language in language mode selector](https://github.com/guilhermeolisi/sindarin-for-vscode/blob/master/resources/SindarinStatusBarLanguage.png?raw=true)

The available commands are:
1. Interpret: run Sindarin to interpret the current inscription (Shortcut: Ctrl+Shift+Down Arrow).
2. Walk: interpret the current inscription and run the optimization routine (Shortcut: Ctrl+Shift+Right Arrow).
3. Update: update Sindarin from its online repository. Requires an internet connection (Shortcut: Ctrl+Shift+U, or Ctrl+Alt+U on Linux).
4. Manual: open the Sindarin manual (Shortcut: Ctrl+Shift+M).

Use the Command Palette, keyboard shortcuts or the icons in the editor title.
![Sindarin commands in Command Pallete](https://github.com/guilhermeolisi/sindarin-for-vscode/blob/master/resources/SindarinCommands.png?raw=true)

![Sindarin icons in editor title](https://github.com/guilhermeolisi/sindarin-for-vscode/blob/master/resources/SindarinIcons.png?raw=true)

The icons are enabled automatically for an inscription in Sindarin language mode.

Also, the [Chart.js Preview](https://github.com/chartjs/Chart.js) extension is installed together with the sindarin extension. You can view in VS Code the diffractograms of the .chart.json5 file generated after the interpret or walk commands

![View diffraction in VS Code wit Chart.js](https://github.com/guilhermeolisi/sindarin-for-vscode/blob/master/resources/SindarinDiffractionChart.js.png?raw=true)

## Requirements

You need the Sindarin program installed on your computer. The extension locates it in the following order:

1. **`sindarin.executablePath` setting** *(recommended for custom locations)* — the full path to the Sindarin executable (on macOS, `Sindarin` or, for the portable package, `Sindarin.dll`). A leading `~` is expanded to your home folder.
2. **System PATH** — if `Sindarin` is available on your `PATH` it will be used.
3. **Default folder** — used when neither of the above is set:
   * Windows: `C:\Sindarin`
   * Linux: `~/Sindarin`
   * macOS: `~/Sindarin`

To set a custom path, open VS Code Settings, search for *Sindarin*, and fill in **Sindarin: Executable Path** — or add to your `settings.json`:

```json
{
  "sindarin.executablePath": "D:\\Tools\\Sindarin\\Sindarin.exe"
}
```

> When Sindarin is **not** in the default folder, the in-editor **Update** command may not complete on Linux and macOS (it still works from the command line). On Windows it works normally.

#### macOS — .NET runtime

On a Mac with Apple silicon, **Install automatically** uses a package that already includes .NET when one is available, and nothing else is needed.

Otherwise (Macs with an Intel processor, and the portable package), Sindarin requires the [.NET runtime](https://dotnet.microsoft.com/en-us/download/dotnet) to be installed. The extension automatically checks whether the correct version is available the first time you run a command. If it is not installed, a notification will appear with two options:

- **Install automatically** — downloads and installs the runtime silently in the background using the official Microsoft install script (no administrator password required).
- **Download page** — opens the .NET download page in your browser so you can install it manually.

### Download Sindarin

Download the package for your platform (these links always point to the latest release):

* [Windows x64](https://nimlothrelease.blob.core.windows.net/sindarinrelease/Sindarin-windows-x64.zip)
* [Windows x86](https://nimlothrelease.blob.core.windows.net/sindarinrelease/Sindarin-windows-x86.zip)
* [Windows ARM64](https://nimlothrelease.blob.core.windows.net/sindarinrelease/Sindarin-windows-arm64.zip)
* [Linux x64](https://nimlothrelease.blob.core.windows.net/sindarinrelease/Sindarin-linux-x64.zip)
* [macOS x64](https://nimlothrelease.blob.core.windows.net/sindarinrelease/Sindarin-macos-x64.zip)

Unzip the downloaded file into the default folder (or into the folder you configured in `sindarin.executablePath`). On Linux, the program was tested only on the Ubuntu distribution.

After the first install, the extension's **Update** command keeps Sindarin up to date automatically, so you normally only need to download manually once.

## About Sindarin Library

Sindarin is a computer library for crystal diffraction calculations. It can be run by some command lines by the "Sindarin" executable. Sindarin for VSCode is an extension of this text editor that allows the same features without typing any command line, besides facilitating the editing of the sindarin file (.sin) and showing the diffractograms resulting from the calculation in the editor itself. The Sindarin file is a plain text file written with a simple and flexible syntax that is used as input to diffraction model information. The text is "interpreted" by the algorithm, and then objects representing the diffraction experiment are created in the memory and the theoretical diffractogram is calculated. The optimization algorithm nonlinear least squares (NLS) with Marquart or dumping stabilization is used to fit the parameters.

A dedicated code editor with various diffraction and syntax tools will be available soon.

### Some Features

* Rietveld refinement with full crystal strucutre calculation
* Le Bail and --- refinements without atoms information, only lattice parameters
* Calculation of profiles without any crystallographic information 
    * with isotropic and anisotropic function for size and microstrain
* Fundamental Parameters Approach (FPA), for an accurate instrumental profile calculation
* Whole Pattern Powder Modeling (WPPM), for microstrucutre calculation
    * Crystals size distribuction
    * Dislocation
    * Stacking fault
* Intensity corrections
    * Lorentz-Polarization 
    * Absorption Capillary sample
    * Absorption Thin Film
    * Variable Slit
    * Preferred orientation
    * Custom absorption function correction
    * Arbitraty peak intensity correction
* Peak position correction
    * Zero
    * Sample Displacement
        * Flat speciment (reflection geometry)
        * Capillary sepciment (tramission geometry)
    * From Capillary speciment absorption
    * Arbitrary peak shift
* Diffractometers geometries
    * Bragg Bretano
    * Fixed incident angle
* Anomalous Scattering
    * Internal values of each atoms
    * Refinable anomalous scattering factors
* Background can be fitted with multiples function
    * Pre-determined functions
    * Custom background function
* Multiple data file
* Simultaneous refinement of multiple diffraction measurements

At the moment Sindarin calcule **X-Ray Powder Diffraction** Pattern

More information about Sindarin can be found in site: [https://nimloth.app/sindarin/](https://nimloth.app/sindarin/)

**Have a Good Work!**

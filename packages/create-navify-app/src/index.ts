#!/usr/bin/env node

import inquirer from "inquirer";
import fs from "fs-extra";
import https from "https";
import path from "path";
import spawn from "cross-spawn";
import questions, { IAnswers } from "./quiz";
import chalk from "chalk";

inquirer.prompt(questions).then(async (answers: IAnswers) => {
  try {
    const packageManager = findPackageManager();
    const projectDir = path.join(".", answers.nameId);
    const devDependencies = [
      "@types/react",
      "@types/react-dom",
      "navify-creator",
    ].sort();

    await fs.mkdir(projectDir);
    await fs.mkdir(path.join(projectDir, "src"));
    await fs.mkdir(path.join(projectDir, "src/types"));
    await fs.writeFile(
      path.join(projectDir, "package.json"),
      generatePackageJson(answers.nameId)
    );
    await fs.writeFile(
      path.join(projectDir, "tsconfig.json"),
      generateTSConfig()
    );
    await fs.writeFile(
      path.join(projectDir, ".gitattributes"),
      "dist/* linguist-vendored"
    );
    await fs.copy(
      path.join(__dirname, "../template/gitignore"),
      path.join(projectDir, ".gitignore")
    );
    await fs.copy(
      path.join(__dirname, "../template/css-modules.d.ts"),
      path.join(projectDir, "src/types/css-modules.d.ts")
    );
    await fs.copy(
      path.join(__dirname, "../template/navify.d.ts"),
      path.join(projectDir, "src/types/navify.d.ts")
    );

    if (answers.generateExample) {
      await fs.copy(
        path.join(
          __dirname,
          "../template",
          answers.type === "Extension" ? "extension" : "customapp"
        ),
        path.join(projectDir, "src")
      );
    }

    await fs.writeFile(
      path.join(projectDir, "src/settings.json"),
      generateSettings(answers)
    );

    await download(
      "https://raw.githubusercontent.com/navify/navify-creator/main/README.md",
      path.join(projectDir, "README.md")
    );

    const installArgs = packageManager === "npm"
      ? ["install", "--save-dev", ...devDependencies]
      : ["add", "--save-dev", ...devDependencies];
    const install = spawn.sync(packageManager, installArgs, {
      cwd: projectDir,
      stdio: "inherit",
      shell: false,
    });
    if (install.error) throw new Error(`Could not run ${packageManager}: ${install.error.message}`);
    if (install.status !== 0) throw new Error(`${packageManager} failed with exit code ${install.status}`);

    console.log(
      `\n\n${chalk.green(
        "Success:"
      )} A Navify Creator project has been created`
    );
  } catch (err) {
    console.error(`\n\n${chalk.red("Error, something went wrong:")}`, err instanceof Error ? err.message : err);
    process.exitCode = 1;
  }
}).catch((error) => {
  console.error(chalk.red("Could not start Navify Creator:"), error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

function findPackageManager() {
  const userAgent = process.env.npm_config_user_agent || "";
  const preferred = userAgent.startsWith("pnpm") ? "pnpm" : userAgent.startsWith("yarn") ? "yarn" : "";
  const candidates = preferred ? [preferred, "pnpm", "npm"] : ["pnpm", "npm"];

  for (const candidate of candidates) {
    const result = spawn.sync(candidate, ["--version"], { stdio: "ignore", shell: false });
    if (!result.error && result.status === 0) return candidate;
  }

  throw new Error("No supported package manager was found. Install Node.js with npm, or install pnpm.");
}

function download(url: string, destination: string) {
  return new Promise<void>((resolve, reject) => {
    const request = https.get(url, (response) => {
      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`Download failed with HTTP ${response.statusCode}: ${url}`));
        return;
      }

      const output = fs.createWriteStream(destination);
      response.pipe(output);
      output.on("finish", () => output.close(() => resolve()));
      output.on("error", reject);
    });
    request.on("error", reject);
  });
}

function generatePackageJson(name: string) {
  return JSON.stringify(
    {
      name: name,
      version: "0.1.0",
      private: true,
      scripts: {
        build: "navify-creator",
        "build-local": "navify-creator --out=dist --minify",
        watch: "navify-creator --watch",
      },
      license: "MIT",
    },
    null,
    2
  );
}

function generateTSConfig() {
  return JSON.stringify(
    {
      compilerOptions: {
        target: "ES2017",
        jsx: "react",
        module: "commonjs",
        resolveJsonModule: true,
        outDir: "dist",
        esModuleInterop: true,
        forceConsistentCasingInFileNames: true,
        strict: true,
        skipLibCheck: true,
      },
      include: ["./src/**/*.*"],
    },
    null,
    2
  );
}

function generateSettings(answers: IAnswers) {
  let settings;
  if (answers.type === "Extension") {
    settings = {
      nameId: answers.nameId,
    };
  } else {
    settings = {
      displayName: answers.displayName,
      nameId: answers.nameId,
      ...(answers.generateExample
        ? {
            icon: "css/icon.svg",
            activeIcon: "css/icon.svg",
          }
        : {}),
    };
  }

  return JSON.stringify(settings, null, 2);
}

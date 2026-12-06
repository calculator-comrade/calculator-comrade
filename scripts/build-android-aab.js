import { emitKeypressEvents } from "node:readline";
import { buildAndroidAab } from "./build-android-aab-core.js";

function readSecret(prompt) {
    return new Promise((resolve, reject) => {
        let secret = "";
        const previouslyRaw = process.stdin.isRaw === true;
        const finish = (error) => {
            process.stdin.removeListener("keypress", onKeypress);
            process.stdin.setRawMode(previouslyRaw);
            process.stdin.pause();
            process.stdout.write("\n");
            if (error) reject(error);
            else resolve(secret);
        };
        const onKeypress = (characters, key) => {
            if ((key?.ctrl && key?.name === "c") || key?.name === "escape") {
                finish(new Error("Cancelled"));
            } else if (key?.name === "return" || key?.name === "enter") {
                finish(secret.length === 0 ? new Error("Password cannot be empty") : null);
            } else if (key?.name === "backspace" || key?.name === "delete") {
                secret = Array.from(secret).slice(0, -1).join("");
            } else if (!key?.ctrl && !key?.meta && typeof characters === "string") {
                // Raw terminal input is not echoed; handle typing and pasting.
                secret += characters.replace(/[\r\n]/g, "");
            }
        };

        process.stdin.on("keypress", onKeypress);
        process.stdin.setRawMode(true);
        process.stdin.resume();
        // Enable no-echo mode before displaying the prompt to avoid an input race.
        process.stdout.write(`${prompt}: `);
    });
}

async function signingEnvironment(variables, buildEnv) {
    const missing = [...variables].filter(([variable]) => !process.env[variable]);
    if (missing.length > 0) {
        if (!process.stdin.isTTY || !process.stdout.isTTY || typeof process.stdin.setRawMode !== "function") {
            throw new Error(
                `Missing signing environment variable(s): ${missing.map(([variable]) => variable).join(", ")}. ` +
                "Set them in CI/CD or run 'npm run build:android:aab' in an interactive terminal.",
            );
        }
        emitKeypressEvents(process.stdin);
    }

    const env = { ...buildEnv };
    for (const [variable, property] of variables) {
        env[variable] = process.env[variable] || await readSecret(`${property} (${variable})`);
    }
    return env;
}

buildAndroidAab(signingEnvironment).catch((error) => {
    console.error(`\nAndroid AAB build failed: ${error.message}`);
    process.exitCode = 1;
});

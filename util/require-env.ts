export function requireEnv(name: string): string {
    const possibleEnvVar = process.env[name];

    if (!possibleEnvVar) {
        throw new Error(`Missing environment variable: ${name}.`);
    }

    return possibleEnvVar;
}

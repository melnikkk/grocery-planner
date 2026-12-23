import { ConfigError } from './config';

export function exitWith(message: string): never {
  console.error(message);
  return process.exit(1);
}

export const configOrExit = <Loaded>(load: (env: NodeJS.ProcessEnv) => Loaded): Loaded => {
  try {
    return load(process.env);
  } catch (error) {
    return exitWith(error instanceof ConfigError ? error.message : 'Invalid configuration');
  }
};

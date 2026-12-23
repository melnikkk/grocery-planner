const databaseName = (url: string): string => decodeURIComponent(new URL(url).pathname.slice(1));

export const assertTestDatabase = (testUrl: string, developmentUrl: string | undefined): void => {
  const name = databaseName(testUrl);
  if (!/^[a-z0-9_]+_test$/.test(name)) {
    throw new Error('Refusing to run API tests: the database name must end with "_test"');
  }
  if (developmentUrl !== undefined && databaseName(developmentUrl) === name) {
    throw new Error('Refusing to run API tests against the development database');
  }
};

export const withDatabaseName = (url: string, name: string): string => {
  const copy = new URL(url);
  copy.pathname = `/${name}`;
  return copy.toString();
};

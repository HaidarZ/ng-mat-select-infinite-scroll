/**
 * Generate minimum/latest consumer configurations from compatibility.json.
 * Usage: npm run compat:generate after changing the compatibility matrix.
 * Overwrites tracked package.json, angular.json, and tsconfig.json files
 * under compat/angular-*. It does not install dependencies or update lockfiles.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const policy = JSON.parse(await readFile(join(root, 'compatibility.json'), 'utf8'));
for (const consumer of policy.consumers) {
  // Minimum fixtures use that major's first supported release and TypeScript range.
  for (const minimum of [false, true]) {
    const row = minimum
      ? {
          ...consumer,
          angular: consumer.minimum,
          material: consumer.minimum,
          cli: consumer.minimum,
          builder: consumer.minimum,
          typescript: consumer.minimumTypescript,
          overrides: consumer.minimumOverrides ?? consumer.overrides,
        }
      : consumer;
    const dir = join(root, 'compat', `angular-${row.major}${minimum ? '-minimum' : ''}`);
    await mkdir(dir, { recursive: true });
    // Angular 18 introduced the standalone application builder without Webpack.
    const application = row.major >= 18;
    const dependencies = Object.fromEntries(
      [
        'animations',
        'common',
        'compiler',
        'core',
        'forms',
        'platform-browser',
        'platform-browser-dynamic',
      ].map((name) => [`@angular/${name}`, row.angular]),
    );
    Object.assign(dependencies, {
      '@angular/material': row.material,
      '@angular/cdk': row.material,
      rxjs: policy.rxjs,
      tslib: '2.8.1',
      'zone.js': row.zone,
    });
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify(
        {
          name: `infinite-scroll-angular-${row.major}-consumer`,
          private: true,
          scripts: { build: 'ng build --configuration production' },
          overrides: row.overrides,
          dependencies,
          devDependencies: {
            '@angular/cli': row.cli,
            [application ? '@angular/build' : '@angular-devkit/build-angular']: row.builder,
            '@angular/compiler-cli': row.angular,
            typescript: row.typescript,
          },
        },
        null,
        2,
      ) + '\n',
    );
    await writeFile(
      join(dir, 'angular.json'),
      JSON.stringify(
        {
          version: 1,
          cli: { analytics: false, cache: { enabled: false } },
          projects: {
            consumer: {
              projectType: 'application',
              root: '',
              sourceRoot: 'src',
              architect: {
                build: {
                  builder: application
                    ? '@angular/build:application'
                    : '@angular-devkit/build-angular:browser',
                  options: {
                    outputPath: application ? { base: 'dist', browser: '' } : 'dist',
                    index: 'src/index.html',
                    [application ? 'browser' : 'main']: 'src/main.ts',
                    polyfills: ['zone.js'],
                    tsConfig: 'tsconfig.json',
                    styles: ['node_modules/@angular/material/prebuilt-themes/indigo-pink.css'],
                    aot: true,
                  },
                  configurations: {
                    production: { optimization: true, outputHashing: 'none', sourceMap: false },
                  },
                },
              },
            },
          },
        },
        null,
        2,
      ) + '\n',
    );
    // Build against installed packages, with no path mapping to library source.
    await writeFile(
      join(dir, 'tsconfig.json'),
      JSON.stringify(
        {
          compilerOptions: {
            target: 'ES2022',
            module: 'ES2022',
            moduleResolution: row.major >= 17 ? 'bundler' : 'node',
            experimentalDecorators: true,
            useDefineForClassFields: false,
            strict: true,
            skipLibCheck: false,
            lib: ['ES2022', 'DOM'],
            types: [],
            esModuleInterop: true,
          },
          angularCompilerOptions: { strictTemplates: true },
          files: ['src/main.ts'],
        },
        null,
        2,
      ) + '\n',
    );
  }
}
console.log(`Generated ${policy.consumers.length * 2} consumer configurations`);

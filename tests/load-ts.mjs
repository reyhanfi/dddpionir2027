import { readFileSync } from 'node:fs';
import ts from 'typescript';

function moduleUrl(url) {
  const { outputText } = ts.transpileModule(readFileSync(url, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  });
  const compiled = outputText.replace(/from (['"])(\.[^'"]+)\1/g, (_, quote, specifier) => {
    const dependency = new URL(`${specifier}.ts`, url);
    return `from ${quote}${moduleUrl(dependency)}${quote}`;
  });
  return `data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`;
}
export function loadTs(url) { return import(moduleUrl(url)); }

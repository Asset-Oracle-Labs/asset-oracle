// Node module-resolution hook used only by `npm test`.
// The app's source uses Vite-style extensionless imports ("./marketTypes").
// Node's ESM loader needs a file extension, so for relative imports that
// cannot be resolved as written, retry with ".ts".
export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    const isRelative = specifier.startsWith("./") || specifier.startsWith("../");
    const hasExtension = /\.[cm]?[jt]sx?$/.test(specifier);
    if (isRelative && !hasExtension) {
      return nextResolve(`${specifier}.ts`, context);
    }
    throw error;
  }
}

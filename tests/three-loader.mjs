// The game vendors Three.js; tests use the exact same version, offline.
const three=new URL('../assets/vendor/three.module.min.js',import.meta.url).href;
export async function resolve(specifier,context,next){
  if(specifier==='three')return {url:three,shortCircuit:true};
  return next(specifier,context);
}

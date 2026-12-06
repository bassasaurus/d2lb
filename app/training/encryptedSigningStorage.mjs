// Account-scoped persistence adapter. Platform crypto and key storage are injected
// so recovery failures exercise the same code used on the device.
export function encryptedSigningStorage({scope,storage,secure,crypto,namespace='offline-signing'}) {
  if(typeof scope!=='string' || !scope)throw new Error('Sign in before accessing saved signatures.');
  const storageKey=`${namespace}:${scope}`,keyName=`${namespace}-key-${scope}`;
  let keyPromise;
  const key=()=>keyPromise || (keyPromise=(async()=>{
    let encoded=await secure.get(keyName);
    if(!encoded){
      if(await storage.get(storageKey))throw new Error('Saved Signing Key Is Unavailable.');
      encoded=await crypto.generate();
      await secure.set(keyName,encoded);
    }
    return crypto.import(encoded);
  })().catch(error=>{keyPromise=null;throw error;}));
  return {
    read:()=>storage.get(storageKey),
    write:value=>storage.set(storageKey,value),
    seal:async value=>crypto.seal(value,await key(),scope),
    open:async value=>crypto.open(value,await key(),scope),
  };
}

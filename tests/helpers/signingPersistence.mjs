import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {encryptedSigningStorage} from '../../app/training/encryptedSigningStorage.mjs';
import {createOfflineSigningStore} from '../../app/training/offlineSigningStore.mjs';

export const review={title:'TEST ONLY Lesson',body:'Synthetic training details',credentials:'0000000CFI',consent:'Confirm',signed:false};
export const drawing={strokes:[[[.1,.2],[.7,.5]]],consent:true,signed_at:'2026-12-01T19:00:00Z',stroke_aspect_ratio:3};
export function persistenceFixture(){
  const bytes=new Map(),keys=new Map(),fault={read:false,write:false,afterWrite:false,keyRead:false,keyWrite:false};
  const metrics={generated:0,writes:0};
  const crypto={
    generate:async()=>{metrics.generated++;return randomBytes(32).toString('base64');},
    import:async value=>Buffer.from(value,'base64'),
    seal:async(value,key,scope)=>{
      const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(scope));
      const data=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
      return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64');
    },
    open:async(value,key,scope)=>{
      const data=Buffer.from(value,'base64'),cipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12));
      cipher.setAuthTag(data.subarray(12,28));cipher.setAAD(Buffer.from(scope));
      return Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]).toString('utf8');
    },
  };
  const adapter=scope=>encryptedSigningStorage({scope,crypto,
    storage:{get:async name=>{if(fault.read)throw Error('Storage unavailable');return bytes.get(name);},
      set:async(name,value)=>{if(fault.write)throw Error('Storage full');bytes.set(name,value);metrics.writes++;if(fault.afterWrite)throw Error('Write acknowledgement lost');}},
    secure:{get:async name=>{if(fault.keyRead)throw Error('Device locked');return keys.get(name);},
      set:async(name,value)=>{if(fault.keyWrite)throw Error('Key storage unavailable');keys.set(name,value);}},
  });
  return {bytes,keys,fault,metrics,adapter,store:(scope='a')=>createOfflineSigningStore(adapter(scope))};
}

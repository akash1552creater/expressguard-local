import { randomUUID } from 'node:crypto';

const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const isRecord=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const keyPattern=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const reserved=new Set(['constructor','prototype','__proto__']);
const types=new Set(['string','number','integer','boolean','array','object']);
const matches=(value,type)=>type==='integer'?Number.isInteger(value):type==='number'?typeof value==='number'&&Number.isFinite(value):type==='array'?Array.isArray(value):type==='object'?isRecord(value):typeof value===type;

export function validate(schema,{source='body',allowUnknown=false}={}) {
  if(!isRecord(schema)||!['body','query','params'].includes(source)) throw new TypeError('Invalid schema or source');
  const fields=Object.entries(schema).map(([name, rule])=>{
    if(!keyPattern.test(name)||reserved.has(name)||!isRecord(rule)||!types.has(rule.type)) throw new TypeError('Invalid rule for '+name);
    if(rule.required!==undefined&&typeof rule.required!=='boolean')throw new TypeError('required must be boolean');
    for(const key of ['minLength','maxLength']) if(rule[key]!==undefined&&(!Number.isInteger(rule[key])||rule[key]<0||rule.type!=='string'))throw new TypeError('Invalid '+key+' for '+name);
    if(rule.minLength>rule.maxLength)throw new TypeError('minLength exceeds maxLength');
    for(const key of ['min','max']) if(rule[key]!==undefined&&(!Number.isFinite(rule[key])||!['number','integer'].includes(rule.type)))throw new TypeError('Invalid '+key+' for '+name);
    if(rule.min>rule.max) throw new TypeError('min exceeds max');
    return [name,{...rule}];
  });
  const known=new Set(fields.map(([name])=>name));
  return function validateRequest(req,res,next){
    const value=req[source];
    if(!isRecord(value))return res.status(400).json({error:'INVALID_REQUEST',issues:[{field:source,code:'EXPECTED_OBJECT'}]});
    const issues=[];
    for(const [name, rule] of fields){
      if(!own(value,name)||value[name]===undefined){
        if(rule.required)issues.push({field:name,code:'REQUIRED'});
        continue;
      }
      const v=value[name];
      if(!matches(v,rule.type)){issues.push({field:name,code:'INVALID_TYPE'});continue;}
      if(rule.minLength!==undefined&&v.length<rule.minLength)issues.push({field:name,code:'TOO_SHORT'});
      if(rule.maxLength!==undefined&&v.length>rule.maxLength)issues.push({field:name,code:'TOO_LONG'});
      if(rule.min!==undefined&&v<rule.min)issues.push({field:name,code:'BELOW_MIN'});
      if(rule.max!==undefined&&v>rule.max)issues.push({field:name,code:'ABOVE_MAX'});
    }
    for(const key of Object.keys(value))if(reserved.has(key)||(!allowUnknown&&!known.has(key)))issues.push({field:key,code:'UNKNOWN_FIELD'});
    if(issues.length)return res.status(400).json({error:'INVALID_REQUEST',issues});
    return next();
  };
}

export function requestId({trustIncoming=false}={}) {
  return function requestIdMiddleware(req,res,next){
    const incoming=req.headers?.['x-request-id'];
    const id=trustIncoming&&typeof incoming==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(incoming)?incoming:randomUUID();
    res.locals??={};
    res.locals.requestId=id;
    res.setHeader('X-Request-ID',id);
    return next();
  };
}

export function errorHandler({logger=()=>{}}={}) {
  if(typeof logger!=='function')throw new TypeError('logger must be a function');
  return function handleError(error,req,res,next){
    if(res.headersSent)return next(error);
    const requested=error?.status ?? error?.statusCode;
    const status=Number.isInteger(requested)&&requested>=400&&requested<=599?requested:500;
    const requestId=res.locals?.requestId;
    // Keep raw errors and request bodies out of the default response and log.
    try{logger({status,requestId,method:req.method});}catch{}
    return res.status(status).json({error:status>=500?'INTERNAL_ERROR':'REQUEST_FAILED',...(requestId?{requestId}:{})});
  };
}

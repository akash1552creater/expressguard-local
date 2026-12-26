import test from 'node:test';
import assert from 'node:assert/strict';
import {validate, requestId, errorHandler} from '../src/index.js';
function response(){
  return {locals:{},headers:{},status(code){this.statusCode=code;return this;},json(data){this.data=data;return this;},setHeader(k,v){this.headers[k]=v;}};
}
const schema={name:{type:'string',required:true,minLength:2,maxLength:50},marks:{type:'integer',required:true,min:0,max:100}};
test('valid request passes without mutation',()=>{
 const body={name:'Alka',marks:90}; const req={body}; const res=response();let called=0;
 validate(schema)(req,res,()=>called++);
 assert.equal(called,1);assert.deepEqual(body,{name:'Alka',marks:90});
});
test('missing, type and unknown fields are rejected',()=>{
 const res=response();
 validate(schema)({body:{marks:'90',extra:true}},res,()=>assert.fail());
 assert.equal(res.statusCode,400);
 assert.deepEqual(res.data.issues.map(i=>i.code),['REQUIRED','INVALID_TYPE','UNKNOWN_FIELD']);
});
test('range and length errors',()=>{
 const res=response();validate(schema)({body:{name:'a',marks:101}},res,()=>assert.fail());
 assert.deepEqual(res.data.issues.map(i=>i.code),['TOO_SHORT','ABOVE_MAX']);
});
test('invalid schema fails on startup',()=>{
 assert.throws(()=>validate({x:{type:'mystery'}}));
 assert.throws(()=>validate({x:{type:'string',minLength:5,maxLength:3}}));
});
test('prototype-related keys are rejected even when allowing unknown fields',()=>{
 const res=response();validate(schema,{allowUnknown:true})({body:JSON.parse('{"name":"ok","marks":10,"__proto__":{}}')},res,()=>assert.fail());
 assert.equal(res.data.issues[0].code,'UNKNOWN_FIELD');
});
test('query values are not coerced',()=>{
 const res=response();validate({page:{type:'integer'}},{source:'query'})({query:{page:'1'}},res,()=>assert.fail());
 assert.equal(res.statusCode,400);
});
test('request ID defaults to a fresh UUID',()=>{
 const a=response(),b=response();let n=0;
 requestId()({headers:{'x-request-id':'user-controlled'}},a,()=>n++);
 requestId()({headers:{}},b,()=>n++);
 assert.notEqual(a.locals.requestId,'user-controlled');assert.notEqual(a.locals.requestId,b.locals.requestId);assert.equal(n,2);
});
test('trusted ID must match safe characters',()=>{
 const res=response();requestId({trustIncoming:true})({headers:{'x-request-id':'abc-123'}},res,()=>{});
 assert.equal(res.headers['X-Request-ID'],'abc-123');
 const unsafe=response();requestId({trustIncoming:true})({headers:{'x-request-id':'bad id'}},unsafe,()=>{});
 assert.notEqual(unsafe.locals.requestId,'bad id');
});
test('error handler hides secrets and logs metadata only',()=>{
 const res=response();res.locals.requestId='abc';let log;
 errorHandler({logger:v=>log=v})(new Error('SECRET_PASSWORD'),{method:'GET'},res,()=>assert.fail());
 assert.deepEqual(res.data,{error:'INTERNAL_ERROR',requestId:'abc'});assert.equal(res.statusCode,500);
 assert.deepEqual(log,{status:500,requestId:'abc',method:'GET'});
});
test('already sent headers delegate the error',()=>{
 const res=response();res.headersSent=true;const e=new Error('test');let got;
 errorHandler()(e,{},res,value=>got=value);assert.equal(got,e);
});

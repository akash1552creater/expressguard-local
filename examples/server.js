// Optional demo: npm install express@5 --no-save, then node examples/server.js
import express from 'express';
import {validate,requestId,errorHandler} from '../src/index.js';
const app=express();
app.use(requestId());
app.use(express.json({limit:'20kb'}));
app.post('/students',validate({
  name:{type:'string',required:true,minLength:2,maxLength:80},
  marks:{type:'integer',required:true,min:0,max:100}
}),(req,res)=>res.status(201).json({student:req.body,requestId:res.locals.requestId}));
app.use(errorHandler({logger:entry=>console.error(entry)}));
app.listen(3000,'127.0.0.1',()=>console.log('Listening on http://127.0.0.1:3000'));

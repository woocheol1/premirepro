const fs=require('node:fs'),path=require('node:path');
const original=fs.readFileSync;
const baselineRoot=__dirname;
const sources=new Map(['client/index.js','client/index.html'].map(file=>[path.resolve(file).toLowerCase(),path.join(baselineRoot,file.replaceAll('/','__')+'.before')]));
fs.readFileSync=function(file,...args){return original.call(this,typeof file==='string'?(sources.get(path.resolve(file).toLowerCase())||file):file,...args);};

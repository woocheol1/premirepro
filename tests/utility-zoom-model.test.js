const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('../client/utility-zoom-model');
const target = {coverageWidth:1,coverageHeight:1,clipStart:10,clipEnd:12,frameRate:25};
const draft = {scale:100,positionX:.5,positionY:.5,preventMargins:true};
test('gap protection clamps shrink and pan against actual footage coverage',()=>{
  assert.deepEqual(model.normalize({...draft,scale:50,positionX:0},target),{...draft,error:''});
  const large=model.normalize({...draft,scale:150,positionX:5,positionY:-1},target);
  assert.equal(large.positionX,.75);assert.equal(large.positionY,.25);
});
test('guard off preserves 50 percent and explicit off-center placement',()=>{
  const v=model.normalize({...draft,scale:50,positionX:.2,preventMargins:false},target);
  assert.equal(v.scale,50);assert.equal(v.positionX,.2);
});
test('conservative implicit-fit guard differs from source outline coverage',()=>{
  const v=model.normalize({...draft,scale:50},{...target,coverageWidth:2,coverageHeight:2,guardCoverageWidth:1,guardCoverageHeight:1});
  assert.equal(v.scale,100);
});
test('impossible fill and unknown media cannot silently enable apply',()=>{
  assert.ok(model.normalize(draft,{...target,coverageHeight:.2}).error);
  assert.ok(model.normalize(draft,{...target,coverageWidth:null}).error);
});
test('resize keeps center fixed and uniform on each edge and corner',()=>{
  for(const handle of ['nw','n','ne','e','se','s','sw','w']){
    const v=model.resize({...draft,preventMargins:false},{handle,point:{x:1.2,y:1.2}},target);
    assert.equal(v.positionX,.5);assert.equal(v.positionY,.5);assert.equal(v.scale,140);
  }
});
test('timeline slider max excludes out-point and honors trimmed clip length',()=>{
  assert.equal(model.maximumOffset(target),1.96);
  assert.equal(model.maximumOffset({...target,clipEnd:10.04}),0);
});
test('non-finite input cannot become a host transform',()=>{
  assert.throws(()=>model.normalize({...draft,scale:NaN},target),/숫자/);
});
test('protected resizing preserves an off-center anchor by retaining enough scale',()=>{
  const value=model.resize({...draft,scale:150,positionX:.7},{handle:'se',point:{x:.8,y:.6}},target);
  assert.equal(value.positionX,.7);assert.equal(value.positionY,.5);assert.equal(value.scale,140);
});
test('host frame-grid maximum is authoritative for offgrid trim boundaries',()=>{
  assert.equal(model.maximumOffset({...target,maxOffsetSeconds:1.99}),1.99);
});

test('protected pan automatically grows scale to preserve requested upper right position',()=>{
  const value=model.move({...draft,positionX:.8,positionY:.2},target);
  assert.equal(value.scale,160);assert.equal(value.positionX,.8);assert.equal(value.positionY,.2);
  const limit=model.move({...draft,positionX:2,positionY:-1},target);
  assert.equal(limit.scale,200);assert.equal(limit.positionX,1);assert.equal(limit.positionY,0);
});

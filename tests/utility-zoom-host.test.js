const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function fixture(options = {}) {
  function properties(animated) {
    const params={};
    for (const [name, initial] of Object.entries({Position:[.5,.5],Scale:100,'Uniform Scale':true,Rotation:0,'Anchor Point':[.5,.5],Skew:0})) {
      let value=initial;
      params[name]={displayName:name,getValue(){return value;},isTimeVarying(){return animated===name;},setValue(next){value=next;return 0;}};
    }
    return params;
  }
  const params=properties(options.animated);const base=properties(options.baseAnimated);
  const transform={matchName:'ADBE Geometry2',properties:Object.values(params)};
  const clip={nodeId:'clip-a',name:'Source.mp4',mediaType:'Video',start:{seconds:10},end:{seconds:14},
    components:[{matchName:'ADBE Motion',properties:Object.values(base)}],isSelected(){return !options.noSelection;},
    projectItem:{getProjectMetadata(){return options.unknownSource?'':'<x:Column.Intrinsic.VideoInfo>'+(options.sourceWidth||1920)+' x '+(options.sourceHeight||1080)+' (1.0)</x:Column.Intrinsic.VideoInfo>';},getFootageInterpretation(){return {pixelAspectRatio:options.sourcePAR || 1};}}};
  if (!options.noTransform) clip.components.push(transform);
  let player=10;let adds=0;
  const sequence={sequenceID:'seq',name:'Sequence',videoTracks:[{clips:[clip]}],audioTracks:[],getSelection(){return options.noSelection?[]:[clip];},getSettings(){return {videoFrameWidth:options.width||1920,videoFrameHeight:options.height||1080,videoPixelAspectRatio:options.sequencePAR || 1,videoFrameRate:{seconds:1/30}};},getPlayerPosition(){return {seconds:player};},setPlayerPosition(ticks){player=Number(ticks)/254016000000;return 0;}};
  function Time(){this.seconds=0;}
  Object.defineProperty(Time.prototype,'ticks',{get(){return String(Math.round(this.seconds*254016000000));}});
  const qeClip={type:'Clip',start:clip.start,end:clip.end,addVideoEffect(){adds++;clip.components.push(transform);return true;}};
  const sandbox={app:{project:{activeSequence:sequence,path:'C:/test.prproj'},enableQE(){}},Time,File:function(){},Folder:function(){},qe:{project:{getActiveSequence(){return {getVideoTrackAt(){return {numItems:1,getItemAt(){return qeClip;}};}};},getVideoEffectByName(){return {name:'Transform'};}}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../host/index.jsx'),'utf8'),sandbox);
  const call=(name,payload={})=>JSON.parse(sandbox.PremiereAgent[name](JSON.stringify(payload)));
  return {params,base,clip,sequence,qeClip,qeProject:sandbox.qe.project,transform,call,player:()=>player,adds:()=>adds,inspect:()=>call('inspectUtilityZoomTarget',{sequenceID:'seq'})};
}
const apply=(f,extra={})=>f.call('applyUtilityZoomTransform',{target:f.inspect().data,scale:150,positionX:.6,positionY:.4,...extra});
test('no explicit selection never falls back to playhead',()=>{assert.equal(fixture({noSelection:true}).inspect().ok,false);});
test('inspection creates no effect and exposes identity Transform baseline',()=>{
  const f=fixture({noTransform:true});const result=f.inspect();assert.equal(result.ok,true,result.error);
  assert.equal(result.data.scale,100);assert.equal(result.data.transformPresent,false);assert.equal(f.adds(),0);
});
test('apply creates Transform once and preserves every intrinsic Motion property',()=>{
  const f=fixture({noTransform:true});const before=Object.values(f.base).map(p=>p.getValue());
  const result=apply(f);assert.equal(result.ok,true,result.error);assert.equal(result.data.transformAdded,true);
  assert.equal(f.params.Scale.getValue(),150);assert.deepEqual(Object.values(f.base).map(p=>p.getValue()),before);
  assert.equal(apply(f,{scale:160}).ok,true);assert.equal(f.adds(),1);
});
test('existing static Transform is reused with centered anchor and compensated visual center',()=>{
  const f=fixture();f.params['Anchor Point'].setValue([.25,.75]);const target=f.inspect().data;
  assert.equal(target.positionX,.75);assert.equal(target.positionY,.25);
  const result=apply(f,{scale:100,positionX:target.positionX,positionY:target.positionY,preventMargins:false});
  assert.equal(result.ok,true,result.error);assert.deepEqual(Array.from(f.params['Anchor Point'].getValue()),[.5,.5]);
  assert.deepEqual(Array.from(f.params.Position.getValue()),[.75,.25]);assert.equal(f.adds(),0);
});
test('centered static intrinsic scaling is preserved and position compensation is applied',()=>{
  const f=fixture();f.base.Scale.setValue(50);const target=f.inspect().data;assert.equal(target.coverageWidth,.5);
  const result=apply(f,{scale:150,positionX:.6,positionY:.4,preventMargins:false});
  assert.equal(result.ok,true,result.error);assert.equal(f.base.Scale.getValue(),50);
  assert.ok(Math.abs(f.params.Position.getValue()[0]-.7)<1e-9);assert.equal(result.data.positionX,.6);
});
test('margin prevention defaults on and accounts for preserved Motion scale',()=>{
  const f=fixture();f.base.Scale.setValue(50);const result=apply(f,{scale:50,positionX:.9,positionY:.1});
  assert.equal(result.ok,true,result.error);assert.equal(result.data.scale,200);assert.equal(result.data.positionX,.5);
});
test('explicit margin toggle off permits fifty percent',()=>{
  const f=fixture();assert.equal(apply(f,{scale:50,preventMargins:false}).data.scale,50);
});
test('animated Motion or Transform are rejected without writes or key removal',()=>{
  for(const options of [{animated:'Position'},{baseAnimated:'Scale'}]){const f=fixture(options);assert.equal(f.inspect().ok,false);assert.equal(f.params.Scale.getValue(),100);}
});
test('4K source in HD sequence is inspected without requiring nesting',()=>{
  const f=fixture({sourceWidth:3840,sourceHeight:2160});const result=f.inspect();assert.equal(result.ok,true,result.error);assert.equal(result.data.coverageWidth,2);
});
test('matching portrait source and sequence inspect correctly',()=>{
  const result=fixture({width:1080,height:1920,sourceWidth:1080,sourceHeight:1920}).inspect();assert.equal(result.ok,true,result.error);assert.equal(result.data.frameHeight,1920);
});
test('stale selected identity or trim rejects before effect creation',()=>{
  for(const key of ['clipNodeId','clipEnd','sequenceID']){const f=fixture({noTransform:true});const target=f.inspect().data;target[key]=key==='clipEnd'?15:'changed';assert.equal(f.call('applyUtilityZoomTransform',{target,scale:150,positionX:.5,positionY:.5}).ok,false);assert.equal(f.adds(),0);}
});
test('trimmed seek clamps to last included absolute sequence frame even offgrid',()=>{
  const f=fixture();f.clip.start.seconds=10.01;f.clip.end.seconds=14.01;const target=f.inspect().data;
  assert.ok(Math.abs(f.call('seekUtilityZoomTarget',{target,offsetSeconds:0}).data.playheadTime-(10+1/30))<1e-9);
  assert.equal(f.call('seekUtilityZoomTarget',{target,offsetSeconds:99}).data.playheadTime,14);
});
test('setter failure restores earlier Transform values without modifying Motion',()=>{
  const f=fixture();f.params['Anchor Point'].setValue([.25,.25]);f.params.Position.setValue=()=>7;
  assert.equal(apply(f,{preventMargins:false}).ok,false);assert.equal(f.params.Scale.getValue(),100);
  assert.deepEqual(Array.from(f.params['Anchor Point'].getValue()),[.25,.25]);assert.equal(f.base.Scale.getValue(),100);
});
test('preflight missing setter leaves existing Transform untouched',()=>{
  const f=fixture();delete f.params.Position.setValue;assert.equal(apply(f).ok,false);assert.equal(f.params.Scale.getValue(),100);
});
test('multiple Transform and skewed Transform reject instead of overwrite',()=>{
  const f=fixture();f.clip.components.push(f.clip.components[1]);assert.equal(f.inspect().ok,false);
  const g=fixture();g.params.Skew.setValue(3);assert.equal(g.inspect().ok,false);
});
test('multiple selected videos reject even on separate tracks',()=>{
  const f=fixture();const other={...f.clip,nodeId:'clip-b'};f.sequence.videoTracks.push({clips:[other]});f.sequence.getSelection=()=>[f.clip,other];assert.equal(f.inspect().ok,false);
});
test('invalid or uncoverable scale creates no Transform',()=>{
  const f=fixture({noTransform:true});assert.equal(apply(f,{scale:201}).ok,false);assert.equal(f.adds(),0);
  f.base.Scale.setValue(25);assert.equal(apply(f).ok,false);assert.equal(f.adds(),0);
});
test('sequence format changes invalidate cached placement and seeking',()=>{
  const f=fixture();const target=f.inspect().data;f.sequence.getSettings=()=>({videoFrameWidth:1080,videoFrameHeight:1920,videoFrameRate:{seconds:1/30}});
  assert.equal(f.call('seekUtilityZoomTarget',{target,offsetSeconds:1}).ok,false);assert.equal(f.player(),10);
});
test('numeric boolean uniform scale readback is accepted',()=>{
  const f=fixture();f.params['Uniform Scale'].getValue=()=>1;assert.equal(apply(f).ok,true);
});
test('normal Premiere intrinsic Opacity and Time Remapping prefixes do not block Transform',()=>{
  const f=fixture();f.clip.components.push({matchName:'AE.ADBE Opacity',properties:[]},{matchName:'AE.ADBE Time Remapping',properties:[]});
  const result=f.inspect();assert.equal(result.ok,true,result.error);assert.equal(apply(f).ok,true);
});
function splitScaleFixture() {
  const f=fixture();f.params.Scale.displayName='Scale Height';
  let width=100;
  const scaleWidth={displayName:'Scale Width',getValue(){return width;},isTimeVarying(){return false;},setValue(value){width=value;return 0;}};
  f.clip.components[1].properties.push(scaleWidth);
  return {...f,scaleWidth};
}
test('Transform separate Scale Height and Scale Width both receive uniform percentage',()=>{
  const f=splitScaleFixture();const result=apply(f);assert.equal(result.ok,true,result.error);
  assert.equal(f.params.Scale.getValue(),150);assert.equal(f.scaleWidth.getValue(),150);assert.equal(f.base.Scale.getValue(),100);
});
test('failed Position write restores both Transform scale dimensions',()=>{
  const f=splitScaleFixture();f.params.Position.setValue=()=>7;
  assert.equal(apply(f).ok,false);assert.equal(f.params.Scale.getValue(),100);assert.equal(f.scaleWidth.getValue(),100);assert.equal(f.base.Scale.getValue(),100);
});
test('landscape pixel Motion and Transform coordinates preserve centered anchor',()=>{
  const f=fixture();for(const props of [f.base,f.params]){props.Position.setValue([960,540]);props['Anchor Point'].setValue([960,540]);}
  const target=f.inspect().data;assert.equal(target.positionX,.5);assert.equal(target.positionY,.5);
  const result=apply(f);assert.equal(result.ok,true,result.error);
  assert.deepEqual(Array.from(f.params['Anchor Point'].getValue()),[960,540]);
  assert.deepEqual(Array.from(f.params.Position.getValue()),[1152,432]);
  assert.deepEqual(Array.from(f.base.Position.getValue()),[960,540]);
});
test('portrait pixel Motion and Transform coordinates normalize to sequence display',()=>{
  const f=fixture({width:1080,height:1920,sourceWidth:1080,sourceHeight:1920});
  for(const props of [f.base,f.params]){props.Position.setValue([540,960]);props['Anchor Point'].setValue([540,960]);}
  const result=apply(f);assert.equal(result.ok,true,result.error);assert.equal(result.data.positionX,.6);
  assert.deepEqual(Array.from(f.params['Anchor Point'].getValue()),[540,960]);
  assert.deepEqual(Array.from(f.params.Position.getValue()),[648,768]);
});
test('offcenter pixel Transform anchor compensates without changing visual center',()=>{
  const f=fixture();f.params.Position.setValue([960,540]);f.params['Anchor Point'].setValue([480,810]);
  const target=f.inspect().data;assert.equal(target.positionX,.75);assert.equal(target.positionY,.25);
  const result=apply(f,{scale:100,positionX:.75,positionY:.25,preventMargins:false});assert.equal(result.ok,true,result.error);
  assert.deepEqual(Array.from(f.params['Anchor Point'].getValue()),[960,540]);
  assert.deepEqual(Array.from(f.params.Position.getValue()),[1440,270]);
});
test('normalized offscreen Position uses center Anchor units even beyond two',()=>{
  const f=fixture();f.params.Position.setValue([2.5,.5]);assert.equal(f.inspect().data.positionX,2.5);
  const result=apply(f,{positionX:2.5,positionY:.5,preventMargins:false});assert.equal(result.ok,true,result.error);
  assert.equal(result.data.positionX,2.5);assert.equal(f.params.Position.getValue()[0],2.5);
});
test('Motion scale compensation exceeding two remains normalized after apply',()=>{
  const f=fixture();f.base.Scale.setValue(50);
  const result=apply(f,{positionX:1.75,positionY:.5,preventMargins:false});assert.equal(result.ok,true,result.error);
  assert.equal(f.params.Position.getValue()[0],3);assert.equal(result.data.positionX,1.75);
  assert.equal(f.inspect().data.positionX,1.75);
});
test('pixel Position at zero retains Anchor pixel units when recentering',()=>{
  const f=fixture();f.params.Position.setValue([0,0]);f.params['Anchor Point'].setValue([960,540]);
  assert.equal(f.inspect().data.positionX,0);
  const result=apply(f,{positionX:.5,positionY:.5});assert.equal(result.ok,true,result.error);
  assert.deepEqual(Array.from(f.params.Position.getValue()),[960,540]);assert.equal(result.data.positionX,.5);
});

for (const dimensions of [[2560,1440,1920,1080],[3840,2160,1920,1080],[1920,1080,3840,2160],[1280,720,1920,1080],[1920,1080,1080,1920]]) {
  test('source '+dimensions.slice(0,2).join('x')+' maps to sequence '+dimensions.slice(2).join('x'),()=>{
    const [sw,sh,w,h]=dimensions;
    const f=fixture({sourceWidth:sw,sourceHeight:sh,width:w,height:h});
    const result=f.inspect();assert.equal(result.ok,true,result.error);
    assert.equal(result.data.coverageWidth,sw/w);assert.equal(result.data.coverageHeight,sh/h);
    const applied=apply(f,{scale:150,positionX:.6,positionY:.4,preventMargins:false});assert.equal(applied.ok,true,applied.error);
    assert.ok(Math.abs(f.params.Position.getValue()[0]-(.5+.1/(sw/w)))<1e-9);
    assert.ok(Math.abs(f.params.Position.getValue()[1]-(.5-.1/(sh/h)))<1e-9);
    assert.ok(Math.abs(applied.data.positionX-.6)<1e-9);assert.ok(Math.abs(applied.data.positionY-.4)<1e-9);
  });
}
test('QHD pixels use source anchor but sequence Motion position units',()=>{
  const f=fixture({sourceWidth:2560,sourceHeight:1440});
  f.base.Position.setValue([960,540]);f.base['Anchor Point'].setValue([1280,720]);
  f.params.Position.setValue([1280,720]);f.params['Anchor Point'].setValue([1280,720]);
  const result=apply(f,{scale:100,positionX:.6,positionY:.4});assert.equal(result.ok,true,result.error);
  assert.deepEqual(Array.from(f.params['Anchor Point'].getValue()),[1280,720]);
  assert.ok(Math.abs(f.params.Position.getValue()[0]-1472)<1e-9);
  assert.ok(Math.abs(f.params.Position.getValue()[1]-612)<1e-9);
  assert.deepEqual(Array.from(f.base.Position.getValue()),[960,540]);
});
test('QHD source fitted by existing seventy-five percent Motion retains that Motion',()=>{
  const f=fixture({sourceWidth:2560,sourceHeight:1440});f.base.Scale.setValue(75);
  assert.equal(f.inspect().data.coverageWidth,1);
  const result=apply(f,{scale:50,positionX:.5,positionY:.5});assert.equal(result.ok,true,result.error);
  assert.equal(result.data.scale,100);assert.equal(f.base.Scale.getValue(),75);
});
test('native QHD coverage permits seventy-five percent with default gap guard',()=>{
  const f=fixture({sourceWidth:2560,sourceHeight:1440});
  const result=apply(f,{scale:50,positionX:.9,positionY:.1});assert.equal(result.ok,true,result.error);
  assert.equal(result.data.scale,75);assert.equal(result.data.positionX,.5);assert.equal(result.data.positionY,.5);
});
test('static existing Motion placement is compensated without changing it',()=>{
  const f=fixture({sourceWidth:2560,sourceHeight:1440});f.base.Position.setValue([.4,.6]);f.base['Anchor Point'].setValue([.25,.75]);
  const result=apply(f,{scale:100,positionX:.5,positionY:.5,preventMargins:false});assert.equal(result.ok,true,result.error);
  assert.ok(Math.abs(f.params.Position.getValue()[0]-.325)<1e-9);
  assert.ok(Math.abs(f.params.Position.getValue()[1]-.675)<1e-9);
  assert.deepEqual(Array.from(f.base.Position.getValue()),[.4,.6]);
});
test('anamorphic source pixel aspect affects horizontal coverage only',()=>{
  const f=fixture({sourceWidth:1440,sourceHeight:1080,sourcePAR:'4:3',sequencePAR:'1/1'});
  const result=f.inspect();assert.equal(result.ok,true,result.error);assert.equal(result.data.coverageWidth,1);assert.equal(result.data.coverageHeight,1);
});
test('missing source metadata reports missing dimensions, not a size mismatch',()=>{
  const f=fixture({unknownSource:true});const result=f.inspect();assert.equal(result.ok,false);assert.match(result.error,/원본.*해상도.*읽/);assert.doesNotMatch(result.error,/중첩/);
});
test('Premiere RDF attribute VideoInfo accepts comma-separated QHD dimensions',()=>{
  const f=fixture();f.clip.projectItem.getProjectMetadata=()=>'<rdf:Description p:Column.Intrinsic.VideoInfo="2,560 x 1,440 (1.0)"/>';
  const result=f.inspect();assert.equal(result.ok,true,result.error);assert.equal(result.data.sourceWidth,2560);assert.equal(result.data.sourceHeight,1440);
});
test('project columns provide source dimensions when private XML omits VideoInfo',()=>{
  const f=fixture({unknownSource:true});f.clip.projectItem.getProjectColumnsMetadata=()=>JSON.stringify([{ColumnID:'Column.Intrinsic.VideoInfo',ColumnValue:'3840 × 2160 (1.0)'}]);
  const result=f.inspect();assert.equal(result.ok,true,result.error);assert.equal(result.data.coverageWidth,2);
});
test('XMP frame size supplies missing project dimensions without guessing sequence size',()=>{
  for(const xmp of ['<xmpDM:videoFrameSize stDim:w="2560" stDim:h="1440"/>','<xmpDM:videoFrameSize><rdf:Description><stDim:w>2560</stDim:w><stDim:h>1440</stDim:h></rdf:Description></xmpDM:videoFrameSize>']) {
    const f=fixture({unknownSource:true});f.clip.projectItem.getXMPMetadata=()=>xmp;
    const result=f.inspect();assert.equal(result.ok,true,result.error);assert.equal(result.data.sourceWidth,2560);assert.equal(result.data.sourceHeight,1440);
  }
});
test('different-resolution pixel Transform returns from offscreen to source center',()=>{
  const f=fixture({sourceWidth:3840,sourceHeight:2160});f.params['Anchor Point'].setValue([1920,1080]);f.params.Position.setValue([0,0]);
  const result=apply(f,{scale:100,positionX:.5,positionY:.5,preventMargins:false});assert.equal(result.ok,true,result.error);
  assert.deepEqual(Array.from(f.params.Position.getValue()),[1920,1080]);assert.equal(result.data.positionX,.5);
});
test('all SD HD QHD 4K 8K landscape and portrait directions preserve geometry and gap limits',()=>{
  const landscape=[[854,480],[1280,720],[1920,1080],[2560,1440],[3840,2160],[4096,2160],[7680,4320]];
  const formats=landscape.concat(landscape.map(([w,h])=>[h,w]));
  let checks=0;
  for(const [sw,sh] of formats) for(const [w,h] of formats) {
    const f=fixture({sourceWidth:sw,sourceHeight:sh,width:w,height:h});
    for(const motionScale of [50,75,100]) {
      f.base.Scale.setValue(motionScale);
      const coverageX=sw/w*motionScale/100,coverageY=sh/h*motionScale/100;
      for(const scale of [50,100,200]) for(const [x,y] of [[.2,.8],[.5,.5],[.8,.2]]) {
        const label=`${sw}x${sh} -> ${w}x${h}, Motion${motionScale}, Transform${scale}, Position${x}/${y}`;
        const free=apply(f,{scale,positionX:x,positionY:y,preventMargins:false});
        assert.equal(free.ok,true,label+': '+free.error);
        const position=f.params.Position.getValue();
        assert.ok(Math.abs((position[0]-.5)*coverageX+.5-x)<1e-9,label+' source-to-sequence X');
        assert.ok(Math.abs((position[1]-.5)*coverageY+.5-y)<1e-9,label+' source-to-sequence Y');
        assert.ok(Math.abs(free.data.positionX-x)<1e-9,label+' roundtrip X');
        assert.ok(Math.abs(free.data.positionY-y)<1e-9,label+' roundtrip Y');
        assert.equal(f.params.Scale.getValue(),scale,label+' exact free scale');
        const minimum=Math.max(scale,100/coverageX,100/coverageY);
        const guarded=apply(f,{scale,positionX:x,positionY:y});
        if(minimum>200.000001) {
          assert.equal(guarded.ok,false,label+' must identify unfillable 200% bound');
          assert.match(guarded.error,/200%/,label+' specific scale limit error');
          assert.equal(f.params.Scale.getValue(),scale,label+' failed guard cannot change effect');
        } else {
          assert.equal(guarded.ok,true,label+': '+guarded.error);
          const halfW=coverageX*guarded.data.scale/200,halfH=coverageY*guarded.data.scale/200;
          assert.ok(guarded.data.positionX-halfW<=1e-9 && guarded.data.positionX+halfW>=1-1e-9,label+' fills horizontal axis');
          assert.ok(guarded.data.positionY-halfH<=1e-9 && guarded.data.positionY+halfH>=1-1e-9,label+' fills vertical axis');
        }
        assert.equal(f.base.Scale.getValue(),motionScale,label+' preserve Motion');
        checks+=2;
      }
    }
  }
  assert.equal(checks,10584);
});
test('pixel aspect ratio conversion works in both directions without assuming square pixels',()=>{
  for(const [sourcePAR,sequencePAR] of [[4/3,1],[1,4/3],[2,1],[1,2],[4/3,2],[2,4/3]]) {
    const f=fixture({sourceWidth:2560,sourceHeight:1440,sourcePAR,sequencePAR});
    const result=apply(f,{scale:150,positionX:.6,positionY:.4,preventMargins:false});
    assert.equal(result.ok,true,result.error);
    const effectiveWidth=2560*sourcePAR/(1920*sequencePAR);
    assert.ok(Math.abs((f.params.Position.getValue()[0]-.5)*effectiveWidth+.5-.6)<1e-9);
    assert.ok(Math.abs(result.data.positionX-.6)<1e-9);
  }
});
test('default intrinsic variants do not count as unsupported user effects',()=>{
  const f=fixture({noTransform:true});
  for(const matchName of ['AE.ADBE TimeRemapping','AE.ADBE Time Remap','AE.ADBE Volume','AE.ADBE Opacity2','']) {
    const component={matchName,displayName:'Premiere intrinsic'};
    Object.defineProperty(component,'properties',{get(){throw new Error('unrelated intrinsic properties must not be read');}});
    f.clip.components.push(component);
  }
  const inspected=f.inspect();assert.equal(inspected.ok,true,inspected.error);
  const result=apply(f);assert.equal(result.ok,true,result.error);assert.equal(f.adds(),1);
});
test('color and custom effects remain untouched when Transform is added',()=>{
  const f=fixture({noTransform:true});const effects=[];
  for(const matchName of ['AE.ADBE Lumetri','AE.ADBE Gaussian Blur 2','vendor.custom.effect']) {
    const component={matchName,displayName:matchName};
    Object.defineProperty(component,'properties',{get(){throw new Error('unrelated effect properties must not be touched');}});
    effects.push(component);f.clip.components.push(component);
  }
  const result=apply(f);assert.equal(result.ok,true,result.error);assert.equal(f.adds(),1);
  assert.deepEqual(f.clip.components.slice(1,4),effects);assert.equal(f.params.Scale.getValue(),150);
});
test('third-party Transform names cannot be mistaken for the built-in Transform',()=>{
  for(const noTransform of [true,false]) {
    const f=fixture({noTransform});
    const custom={matchName:'Vendor.Transform.Warp',displayName:'Transform Warp'};
    Object.defineProperty(custom,'properties',{get(){throw new Error('must not inspect custom Transform parameters');}});
    f.clip.components.push(custom);
    const result=apply(f);assert.equal(result.ok,true,result.error);
    assert.equal(f.adds(),noTransform?1:0);assert.equal(f.params.Scale.getValue(),150);
    assert.ok(f.clip.components.includes(custom));
  }
});

test('Adobe rounded fractional trim times permit both seek and apply',()=>{
  const f=fixture({noTransform:true});f.clip.start.seconds=376/60;f.clip.end.seconds=8.25;
  const target=f.inspect().data;target.clipStart=6.26666666666667;
  for(const name of ['seekUtilityZoomTarget','applyUtilityZoomTransform']){
    const result=f.call(name,{target,offsetSeconds:1.25,scale:150,positionX:.6,positionY:.4});
    assert.equal(result.ok,true,result.error);
  }
  const changed={...target,clipStart:target.clipStart+1/60};
  assert.equal(f.call('seekUtilityZoomTarget',{target:changed,offsetSeconds:1}).ok,false);
});

for (const locale of ['ko', 'en', 'ja']) {
  test('Given ambiguous '+locale+' Transform names, When applying utility zoom, Then modern match identity adds and updates the effect',()=>{
    const f=fixture({noTransform:true});
    const lookups=[];
    const modern={name:'modern',matchName:'AE.ADBE Geometry2'};
    const legacy={name:'legacy',matchName:'AE.ADBE Geometry'};
    f.qeProject.getVideoEffectByName=(name,matchName)=>{
      lookups.push([name,matchName]);
      if(name==='AE.ADBE Geometry2' && matchName===true) return modern;
      return name===({ko:'변형',en:'Transform',ja:'トランスフォーム'})[locale] ? legacy : null;
    };
    let calls=0;
    f.qeClip.addVideoEffect=(effect)=>{calls++;if(effect===modern)f.clip.components.push(f.transform);return true;};
    const result=apply(f);
    assert.equal(result.ok,true,result.error);
    assert.equal(result.data.transformAdded,true);
    assert.equal(f.params.Scale.getValue(),150);
    assert.ok(Math.abs(f.params.Position.getValue()[0]-.6)<1e-9);
    assert.equal(f.base.Scale.getValue(),100);
    assert.equal(calls,1);
    assert.deepEqual(lookups,[['AE.ADBE Geometry2',true]]);
    assert.equal(apply(f,{scale:175}).ok,true);
    assert.equal(calls,1);
  });
}
test('Given unavailable Transform, When applying utility zoom, Then failure excludes the disabled optional effects feature',()=>{
  const f=fixture({noTransform:true});
  f.qeProject.getVideoEffectByName=()=>null;
  const result=apply(f);
  assert.equal(result.ok,false);
  assert.doesNotMatch(result.error,/Effects feature is disabled/);
  assert.match(result.error,/Transform/);
  assert.equal(f.base.Scale.getValue(),100);
});
test('Given an unprefixed match-ID host, When applying zoom, Then the exact modern identity still works',()=>{
  const f=fixture({noTransform:true});
  f.qeProject.getVideoEffectByName=(name,matchName)=>name==='ADBE Geometry2'&&matchName===true ? {name:'Transform'} : null;
  assert.equal(apply(f).ok,true);
  assert.equal(f.params.Scale.getValue(),150);
  assert.equal(f.adds(),1);
});
test('Given a name-only host resolving modern Transform, When match-ID lookup throws, Then localized lookup remains usable',()=>{
  const f=fixture({noTransform:true});
  const modern={name:'변형',matchName:'AE.ADBE Geometry2'};
  f.qeProject.getVideoEffectByName=(name,matchName)=>{if(matchName)throw Error('unsupported lookup');return name==='변형'?modern:null;};
  const add=f.qeClip.addVideoEffect;
  f.qeClip.addVideoEffect=(effect)=>{assert.equal(effect,modern);return add(effect);};
  assert.equal(apply(f).ok,true);
  assert.equal(f.params.Scale.getValue(),150);
  assert.equal(f.adds(),1);
});
test('Given QE reports success without adding Transform, When applying zoom, Then no success or value change is reported',()=>{
  const f=fixture({noTransform:true});
  f.qeClip.addVideoEffect=()=>true;
  const result=apply(f);
  assert.equal(result.ok,false);
  assert.match(result.error,/컴포넌트 변화 없음/);
  assert.equal(f.inspect().data.transformPresent,false);
  assert.equal(f.base.Scale.getValue(),100);
  assert.equal(f.params.Scale.getValue(),100);
});

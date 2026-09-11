const test = require("node:test");
const assert = require("node:assert/strict");
const { extractSequenceCaptions } = require("../client/subtitle-project-captions");
// Actual Premiere text block layout, with all caption text replaced.
const block = "+AEAAAAAAABEMyIRDAAAAAAABgAKAAQABgAAAGQAAAAAAF4ATAAUABAAAAAAAEgARAAAAAAAAAAAAEAAAAA8AAAAOAA0ADAALAArACQAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGAAAAAAAAAAAAAAADwAAAAgAAAAAAB8ABwBeAAAAAAAAAUQAAAAAAAABlAAAALQAAAA8AAAAAAAAAAookEEAAMhCAAAAAVwAAAAAAEBBAADAQAAAQEAAAMhCXAAAAAIAAAACAAAA0P7//9T+//8BAAAADAAAAAAABgAIAAQABgAAAAQAAAANAAAAQW5pbWF0aW9uVHlwZQAKAAoABwAIAAkACgAAAAAAAAAAAAoACAAFAAYABwAKAAAAAAAAAAEAAAAEAAAAFwAAAEZyZWVzZW50YXRpb24tNlNlbWlCb2xkAAEAAAAMAAAACAAMAAQACAAIAAAACAAAAHgAAAA3AAAARWRpdGVkIGNhcHRpb24gJiA8dGFnPiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAAAADYAGAAAABQAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAACAAEADYAAAACAAAAEAAAABAAAAAAAAAAAABAQvT////4/////P///wQABAAEAAAA";
const ticks = 254016000000;
function fixture(options = {}) {
  const { start = 7, end = 9, content = block, clipType = 'CaptionDataClipTrackItem', empty = false } = options;
  return `<PremiereData Version="3">
  <Sequence ObjectUID="other"><Name>Same</Name><TrackGroups><TrackGroup><Second ObjectRef="empty"/></TrackGroup></TrackGroups></Sequence>
  <Sequence ObjectUID="selected"><Name>Same</Name><TrackGroups><TrackGroup><Second ObjectRef="group"/></TrackGroup></TrackGroups></Sequence>
  <DataTrackGroup ObjectID="empty"><TrackGroup/></DataTrackGroup>
  <DataTrackGroup ObjectID="group"><TrackGroup><Tracks><Track Index="0" ObjectURef="track"/></Tracks></TrackGroup></DataTrackGroup>
  <CaptionDataClipTrack ObjectUID="track"><DataClipTrack><ClipTrack><Track><Name>Edited &amp; final</Name></Track><ClipItems><TrackItems>${empty ? '' : '<TrackItem Index="0" ObjectRef="clip"/>'}</TrackItems></ClipItems></ClipTrack></DataClipTrack></CaptionDataClipTrack>
  <${clipType} ObjectID="clip"><DataClipTrackItem><ClipTrackItem><TrackItem><Start>${start * ticks}</Start><End>${end * ticks}</End></TrackItem><SubClip ObjectRef="trim"/></ClipTrackItem></DataClipTrackItem><BlockVector><BlockVectorItem Index="0" ObjectRef="block"/></BlockVector></${clipType}>
  <SubClip ObjectID="trim"><InPoint>${50 * ticks}</InPoint><OutPoint>${52 * ticks}</OutPoint></SubClip>
  <Block ObjectID="block"><FormattedTextData Encoding="base64">${content}</FormattedTextData></Block>
  <CaptionCollection ObjectID="unused"><CaptionMap><CaptionMapItem><First>0</First><Second ObjectRef="missing-source"/></CaptionMapItem></CaptionMap></CaptionCollection>
  </PremiereData>`;
}
const selected = { sequenceID: 'selected' };
test('reads edited timeline text and placement instead of source captions or source trim', () => {
  const result = extractSequenceCaptions(fixture(), selected);
  assert.equal(result.sequenceID, 'selected');
  assert.equal(result.tracks[0].name, 'Edited & final');
  assert.equal(result.tracks[0].captionCount, 1);
  assert.deepEqual(result.captions, [{ start: 7, end: 9, text: 'Edited caption & <tag>' + ' '.repeat(33), trackIndex: 0, clipIndex: 0 }]);
});
test('selects by exact sequence ID despite duplicate names', () => {
  assert.deepEqual(extractSequenceCaptions(fixture(), { sequenceID: 'other' }).captions, []);
  assert.throws(() => extractSequenceCaptions(fixture(), { sequenceName: 'Same' }), /정확히/);
  assert.throws(() => extractSequenceCaptions(fixture(), { sequenceID: 'absent', sequenceName: 'Same' }), /정확히/);
});
test('distinguishes an empty caption track from a broken reference', () => {
  assert.equal(extractSequenceCaptions(fixture({ empty: true }), selected).tracks[0].captionCount, 0);
  assert.throws(() => extractSequenceCaptions(fixture().replace('ObjectRef="clip"', 'ObjectRef="missing"'), selected), /참조/);
});
test('rejects unsupported clip types and missing blocks', () => {
  assert.throws(() => extractSequenceCaptions(fixture({ clipType: 'LegacyCaption' }), selected), /지원하지/);
  assert.throws(() => extractSequenceCaptions(fixture().replace('<BlockVectorItem Index="0" ObjectRef="block"/>', ''), selected), /블록/);
});
test('rejects malformed XML and invalid timeline timing', () => {
  assert.throws(() => extractSequenceCaptions(fixture().replace('</TrackItems>', '</Broken>'), selected), /XML/);
  assert.throws(() => extractSequenceCaptions(fixture({ start: 9, end: 7 }), selected), /시간/);
  assert.throws(() => extractSequenceCaptions(fixture().replace('<Start>1778112000000</Start>', '<Start/>'), selected), /시간/);
});
test('rejects invalid base64 and unsupported or truncated binary text', () => {
  for (const content of ['invalid!', 'AAAA', Buffer.alloc(64).toString('base64'), block.slice(0, 80)]) {
    assert.throws(() => extractSequenceCaptions(fixture({ content }), selected), { code: 'PROJECT_CAPTIONS_UNSUPPORTED' });
  }
});
test('preserves Unicode and line breaks from the paragraph text', () => {
  const data = Buffer.from(block, 'base64');
  data.fill(32, 360, 415);
  const text = '한글 😀\nsecond line';
  data.write(text, 360, 'utf8');
  assert.equal(extractSequenceCaptions(fixture({ content: data.toString('base64') }), selected).captions[0].text.trim(), text);
});
test('rejects a caption track whose item container cannot be read', () => {
  const xml = fixture().replace('<ClipItems>', '<UnknownItems>').replace('</ClipItems>', '</UnknownItems>');
  assert.throws(() => extractSequenceCaptions(xml, selected), /트랙 구조/);
});
test('keeps distinct tracks and sorts captions by timeline placement', () => {
  const xml = fixture().replace('<Track Index="0" ObjectURef="track"/>', '<Track Index="1" ObjectURef="track"/><Track Index="0" ObjectURef="track"/>');
  const result = extractSequenceCaptions(xml, selected);
  assert.deepEqual(result.tracks.map(track => track.index), [0, 1]);
  assert.deepEqual(result.captions.map(caption => caption.trackIndex), [0, 1]);
});
test('joins multiple referenced text blocks in their timeline order', () => {
  const xml = fixture().replace('<BlockVectorItem Index="0" ObjectRef="block"/>', '<BlockVectorItem Index="0" ObjectRef="block"/><BlockVectorItem Index="1" ObjectRef="block"/>');
  const text = extractSequenceCaptions(xml, selected).captions[0].text;
  assert.equal(text.split('\n').length, 2);
  assert.equal(text.split('\n')[0], text.split('\n')[1]);
});
test('sorts each track by timeline time when project references are shuffled', () => {
  const xml = fixture()
    .replace('<TrackItem Index="0" ObjectRef="clip"/>', '<TrackItem Index="0" ObjectRef="clip"/><TrackItem Index="1" ObjectRef="earlier"/>')
    .replace('</PremiereData>', `<CaptionDataClipTrackItem ObjectID="earlier"><DataClipTrackItem><ClipTrackItem><TrackItem><Start>${ticks}</Start><End>${ticks * 2}</End></TrackItem></ClipTrackItem></DataClipTrackItem><BlockVector><BlockVectorItem ObjectRef="block"/></BlockVector></CaptionDataClipTrackItem></PremiereData>`);
  const result = extractSequenceCaptions(xml, selected);
  assert.deepEqual(result.tracks[0].captions.map(caption => [caption.start, caption.end, caption.clipIndex]), [[1, 2, 1], [7, 9, 0]]);
});

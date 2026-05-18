const STORAGE_KEY = 'hr018_leave_records_v1';
const $ = (id) => document.getElementById(id);
const leaveTypes = ['กิจ', 'ป่วย', 'คลอดบุตร', 'พักผ่อน'];
let records = loadRecords();
let currentPrintId = records[0]?.id || null;

const today = () => new Date().toISOString().slice(0, 10);
const thaiDate = (iso) => {
  if (!iso) return '........../..................../............';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('th-TH', { day: '2-digit', month: 'long', year: 'numeric' });
};
const shortThaiDate = (iso) => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('th-TH') : '......./.............../.......';
const esc = (value) => String(value ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const dotted = (value, width = 110) => `<span class="dotted" style="min-width:${width}px">${esc(value || '')}</span>`;
const check = (active) => `<span class="box">${active ? '✓' : ''}</span>`;

function loadRecords(){
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch { return []; }
}
function saveRecords(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); }
function uid(){ return 'LR-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2,6).toUpperCase(); }
function dateDiffDays(start, end){
  if(!start || !end) return 0;
  const a = new Date(start + 'T00:00:00');
  const b = new Date(end + 'T00:00:00');
  const diff = Math.round((b - a) / 86400000) + 1;
  return diff > 0 ? diff : 0;
}
function getFiscalYear(dateIso){
  const d = dateIso ? new Date(dateIso + 'T00:00:00') : new Date();
  const year = d.getFullYear();
  return d.getMonth() >= 9 ? year + 1 : year;
}
function byId(id){ return records.find(r => r.id === id); }

function switchView(name){
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  $(name + 'View').classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.view === name));
  const title = {dashboard:'ภาพรวมใบลา',form:'สร้าง/แก้ไขใบลา',records:'รายการใบลา',print:'แบบฟอร์มพิมพ์'}[name];
  $('pageTitle').textContent = title;
  if(name === 'print') renderPrint();
}
function initSubstituteInputs(){
  $('substituteInputs').innerHTML = [1,2,3,4].map(i => `
    <div class="sub-card">
      <strong>งานที่ ${i}</strong>
      <label>งาน<input id="subTask${i}" placeholder="รายละเอียดงานที่มอบหมาย" /></label>
      <label>ผู้ปฏิบัติงานแทน<input id="subPerson${i}" placeholder="ชื่อผู้แทน" /></label>
      <label>ลงชื่อ<input id="subSign${i}" placeholder="ชื่อ/ลายเซ็น" /></label>
    </div>`).join('');
}
function getFormData(){
  const substitutes = [1,2,3,4].map(i => ({ task: $('subTask'+i).value, person: $('subPerson'+i).value, sign: $('subSign'+i).value }));
  return {
    id: $('recordId').value || uid(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    place:$('place').value, docDate:$('docDate').value, toPerson:$('toPerson').value,
    employeeName:$('employeeName').value, position:$('position').value, department:$('department').value, workStartDate:$('workStartDate').value, tenure:$('tenure').value, vacationQuota:$('vacationQuota').value,
    leaveType:$('leaveType').value, reason:$('reason').value, startDate:$('startDate').value, endDate:$('endDate').value,
    leaveDays:Number($('leaveDays').value || 0), leaveHours:Number($('leaveHours').value || 0), partialDetail:$('partialDetail').value, contactAddress:$('contactAddress').value, phone:$('phone').value,
    lastLeaveType:$('lastLeaveType').value, lastStartDate:$('lastStartDate').value, lastEndDate:$('lastEndDate').value, lastDays:Number($('lastDays').value || 0), lastHours:Number($('lastHours').value || 0),
    substitutes,
    checkerName:$('checkerName').value, checkerPosition:$('checkerPosition').value, checkerDate:$('checkerDate').value,
    supervisorDecision:$('supervisorDecision').value, supervisorRemark:$('supervisorRemark').value, supervisorName:$('supervisorName').value, supervisorPosition:$('supervisorPosition').value, supervisorDate:$('supervisorDate').value,
    approvalStatus:$('approvalStatus').value, approverName:$('approverName').value, approverPosition:$('approverPosition').value, approverDate:$('approverDate').value,
  };
}
function setFormData(r = {}){
  $('recordId').value = r.id || '';
  ['place','docDate','toPerson','employeeName','position','department','workStartDate','tenure','vacationQuota','leaveType','reason','startDate','endDate','leaveDays','leaveHours','partialDetail','contactAddress','phone','lastLeaveType','lastStartDate','lastEndDate','lastDays','lastHours','checkerName','checkerPosition','checkerDate','supervisorDecision','supervisorRemark','supervisorName','supervisorPosition','supervisorDate','approvalStatus','approverName','approverPosition','approverDate'].forEach(id => { if($(id)) $(id).value = r[id] ?? ''; });
  if(!r.id){ $('docDate').value = today(); $('approvalStatus').value = 'รอตรวจสอบ'; $('tenure').value = 'น้อยกว่า 5 ปี'; $('leaveType').value = 'กิจ'; $('supervisorDecision').value = 'เห็นสมควรอนุญาต'; }
  [1,2,3,4].forEach(i => { const s = r.substitutes?.[i-1] || {}; $('subTask'+i).value = s.task || ''; $('subPerson'+i).value = s.person || ''; $('subSign'+i).value = s.sign || ''; });
}
function calculateCurrentDays(){ $('leaveDays').value = dateDiffDays($('startDate').value, $('endDate').value) || $('leaveDays').value || ''; }
function saveForm(e){
  e.preventDefault();
  const data = getFormData();
  const idx = records.findIndex(r => r.id === data.id);
  if(idx >= 0) records[idx] = {...records[idx], ...data, updatedAt:new Date().toISOString()}; else records.unshift(data);
  saveRecords(); currentPrintId = data.id; renderAll(); switchView('print');
}
function resetForm(){ $('leaveForm').reset(); setFormData({}); }
function editRecord(id){ setFormData(byId(id)); switchView('form'); }
function deleteRecord(id){
  if(!confirm('ต้องการลบใบลานี้ใช่ไหม?')) return;
  records = records.filter(r => r.id !== id); saveRecords(); currentPrintId = records[0]?.id || null; renderAll();
}
function duplicateRecord(id){ const src = byId(id); if(!src) return; const copy = {...src, id:uid(), docDate:today(), approvalStatus:'รอตรวจสอบ', createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()}; records.unshift(copy); saveRecords(); currentPrintId = copy.id; renderAll(); }
function statusBadge(status){ const cls = status === 'อนุญาต' ? 'approved' : status === 'ไม่อนุญาต' ? 'rejected' : 'pending'; return `<span class="badge ${cls}">${esc(status || 'รอตรวจสอบ')}</span>`; }
function renderDashboard(){
  $('statTotal').textContent = records.length;
  $('statPending').textContent = records.filter(r => (r.approvalStatus || 'รอตรวจสอบ') === 'รอตรวจสอบ').length;
  $('statApproved').textContent = records.filter(r => r.approvalStatus === 'อนุญาต').length;
  $('statRejected').textContent = records.filter(r => r.approvalStatus === 'ไม่อนุญาต').length;
  $('recentList').innerHTML = records.slice(0,5).map(r => `<div class="mini-item"><strong>${esc(r.employeeName || '-')} · ${esc(r.leaveType)}</strong><span>${thaiDate(r.startDate)} - ${thaiDate(r.endDate)} · ${statusBadge(r.approvalStatus)}</span></div>`).join('') || '<div class="empty-state">ยังไม่มีใบลา</div>';
}
function renderRecords(){
  const q = $('searchBox')?.value?.trim().toLowerCase() || '';
  const list = records.filter(r => [r.employeeName,r.department,r.leaveType,r.approvalStatus].join(' ').toLowerCase().includes(q));
  $('recordsTable').querySelector('tbody').innerHTML = list.map(r => `<tr><td>${shortThaiDate(r.docDate)}</td><td><strong>${esc(r.employeeName || '-')}</strong><br><small>${esc(r.position || '')} ${esc(r.department || '')}</small></td><td>${esc(r.leaveType)}</td><td>${shortThaiDate(r.startDate)} - ${shortThaiDate(r.endDate)}<br><small>${r.leaveDays || 0} วัน ${r.leaveHours || 0} ชม.</small></td><td>${statusBadge(r.approvalStatus)}</td><td><div class="row-actions"><button class="btn ghost" onclick="editRecord('${r.id}')">แก้ไข</button><button class="btn ghost" onclick="currentPrintId='${r.id}';renderAll();switchView('print')">พิมพ์</button><button class="btn ghost" onclick="duplicateRecord('${r.id}')">คัดลอก</button><button class="btn danger" onclick="deleteRecord('${r.id}')">ลบ</button></div></td></tr>`).join('') || `<tr><td colspan="6" class="empty-state">ไม่พบข้อมูล</td></tr>`;
}
function renderPrintSelect(){
  const select = $('printRecordSelect');
  select.innerHTML = records.map(r => `<option value="${r.id}" ${r.id===currentPrintId?'selected':''}>${esc(r.employeeName || '-')} | ${esc(r.leaveType)} | ${shortThaiDate(r.startDate)}</option>`).join('');
  if(!currentPrintId && records[0]) currentPrintId = records[0].id;
}
function calcStats(record){
  const fy = getFiscalYear(record?.startDate);
  const stats = {};
  leaveTypes.forEach(t => {
    const prev = records.filter(r => r.id !== record.id && r.employeeName === record.employeeName && r.leaveType === t && getFiscalYear(r.startDate) === fy && r.approvalStatus !== 'ไม่อนุญาต');
    const prevDays = prev.reduce((sum,r)=>sum + Number(r.leaveDays||0),0);
    const prevHours = prev.reduce((sum,r)=>sum + Number(r.leaveHours||0),0);
    const thisDays = record.leaveType === t ? Number(record.leaveDays||0) : 0;
    const thisHours = record.leaveType === t ? Number(record.leaveHours||0) : 0;
    stats[t] = {prev:`${prevDays} / ${prevHours}`, current:`${thisDays} / ${thisHours}`, total:`${prevDays+thisDays} / ${prevHours+thisHours}`, count:prev.length + (record.leaveType === t ? 1 : 0)};
  });
  return stats;
}
function renderPrint(){
  renderPrintSelect();
  const r = byId(currentPrintId) || records[0];
  if(!r){ $('printDocument').innerHTML = '<div class="empty-state">ยังไม่มีข้อมูลใบลา กรุณาสร้างใบลาก่อน</div>'; return; }
  const stats = calcStats(r);
  const subRows = [0,2].map(start => `<tr>${[start,start+1].map(i => { const s = r.substitutes?.[i] || {}; return `<td><strong>${i+1}. งาน</strong> ${dotted(s.task, 190)}<br>ผู้ปฏิบัติงานแทน ${dotted(s.person, 145)} ลงชื่อ ${dotted(s.sign, 115)}</td>`; }).join('')}</tr>`).join('');
  $('printDocument').innerHTML = `
    <h1>แบบใบลากิจ ลาป่วย ลาคลอด ลาพักผ่อน</h1>
    <div class="doc-top"><div></div><div>เขียนที่ ${dotted(r.place, 230)}<br>วันที่ ${dotted(thaiDate(r.docDate), 190)}</div></div>
    <div class="doc-line">เรียน ${dotted(r.toPerson, 600)}</div>
    <div class="doc-line">ข้าพเจ้า ${dotted(r.employeeName, 270)} ตำแหน่ง ${dotted(r.position, 220)} สังกัด ${dotted(r.department, 190)}</div>
    <div class="doc-line">ข้าพเจ้าขอลา ${leaveTypes.map(t => `<span class="check">${check(r.leaveType===t)} ${t}</span>`).join('')} ${r.leaveType==='อื่นๆ' ? `อื่นๆ ${dotted(r.reason,150)}` : ''}</div>
    <div class="doc-line">โปรดระบุเหตุผล ${dotted(r.reason, 560)}</div>
    <div class="doc-line">พักผ่อน โปรดระบุ ว/ด/ป ที่เริ่มงาน ${dotted(thaiDate(r.workStartDate), 170)} อายุงานตามปีงบประมาณ <span class="check">${check(r.tenure==='น้อยกว่า 5 ปี')} น้อยกว่า 5 ปี</span><span class="check">${check(r.tenure==='5 ปีขึ้นไป')} 5 ปีขึ้นไป</span> สิทธิ์ลาพักผ่อน ${dotted(r.vacationQuota, 45)} วัน</div>
    <div class="doc-line">ขอลาตั้งแต่วันที่ ${dotted(thaiDate(r.startDate), 190)} ถึงวันที่ ${dotted(thaiDate(r.endDate), 190)} มีกำหนด ${dotted(r.leaveDays, 50)} วัน ${dotted(r.leaveHours, 50)} ชม.</div>
    <div class="doc-line">กรณีลาไม่เต็มวัน โปรดระบุช่วง/ระยะเวลา ${dotted(r.partialDetail, 530)}</div>
    <div class="doc-line">ในระหว่างลาสามารถติดต่อข้าพเจ้าได้ที่ ${dotted(r.contactAddress, 330)} หมายเลขโทรศัพท์ ${dotted(r.phone, 160)}</div>
    <div class="doc-line">ครั้งสุดท้ายข้าพเจ้าได้ลา ${leaveTypes.map(t => `<span class="check">${check(r.lastLeaveType===t)} ${t}</span>`).join('')}</div>
    <div class="doc-line">ตั้งแต่วันที่ ${dotted(thaiDate(r.lastStartDate), 170)} ถึงวันที่ ${dotted(thaiDate(r.lastEndDate), 170)} มีกำหนด ${dotted(r.lastDays, 50)} วัน ${dotted(r.lastHours, 50)} ชม.</div>
    <strong>ผู้ปฏิบัติงานแทนในระหว่างลา</strong> <span>(ผู้ปฏิบัติงานแทนต้องลงชื่อรับทราบ)</span>
    <table class="print-table"><tbody>${subRows}</tbody></table>
    <div class="signature-grid"><div><strong>สถิติการลาในงวดปีนี้</strong><table class="print-table"><thead><tr><th>ประเภทการลา</th><th>ลามาแล้ว (วัน/ชม.)</th><th>ลาครั้งนี้ (วัน/ชม.)</th><th>รวมเป็น (วัน/ชม.)</th><th>รวมครั้ง</th></tr></thead><tbody>${leaveTypes.map(t => `<tr><td>${t}</td><td>${stats[t].prev}</td><td>${stats[t].current}</td><td>${stats[t].total}</td><td>${stats[t].count}</td></tr>`).join('')}</tbody></table><br>ลงชื่อ ${dotted(r.checkerName, 220)} ผู้ตรวจสอบ<br>(${dotted(r.checkerName, 220)})<br>(ตำแหน่ง) ${dotted(r.checkerPosition, 180)}<br>วันที่ ${dotted(shortThaiDate(r.checkerDate), 145)}</div><div class="signature-box">(ลงชื่อ) ${dotted('',180)}<br>(${dotted(r.employeeName,220)})<br>(ตำแหน่ง) ${dotted(r.position,180)}<br>วันที่ ${dotted(shortThaiDate(r.docDate),145)}<br><br><strong>ความเห็นหัวหน้างาน / หัวหน้าแผนก</strong><br><span class="check">${check(r.supervisorDecision==='เห็นสมควรอนุญาต')} เห็นสมควรอนุญาต</span><br><span class="check">${check(r.supervisorDecision==='อื่นๆ')} อื่นๆ ${dotted(r.supervisorRemark,170)}</span><br>(ลงชื่อ) ${dotted('',180)}<br>(${dotted(r.supervisorName,220)})<br>(ตำแหน่ง) ${dotted(r.supervisorPosition,180)}<br>วันที่ ${dotted(shortThaiDate(r.supervisorDate),145)}<br><br><strong>คำสั่ง</strong><br><span class="check">${check(r.approvalStatus==='อนุญาต')} อนุญาต</span><span class="check">${check(r.approvalStatus==='ไม่อนุญาต')} ไม่อนุญาต</span><br>(ลงชื่อ) ${dotted('',180)}<br>(${dotted(r.approverName,220)})<br>(ตำแหน่ง) ${dotted(r.approverPosition,180)}<br>วันที่ ${dotted(shortThaiDate(r.approverDate),145)}</div></div>
    <div class="note"><strong><u>หมายเหตุ</u></strong><br>การลากิจ หมายถึง งานหรือภาระหรือกิจธุระอันจำเป็นที่จะต้องไปดำเนินการด้วยตนเอง บุคคลอื่นไม่สามารถกระทำแทนได้ ทั้งนี้ ผลการพิจารณาของผู้บริหารถือเป็นที่สิ้นสุด<br><u>ตัวอย่างการลากิจธุระอันจำเป็น ได้แก่</u><br>- ลาไปทำบัตรประชาชน ใบขับขี่ เป็นพยานตามหมายเรียกของศาล ติดต่อราชการ<br>- ลาเพื่อกิจธุระอันจำเป็นของบุคคลในครอบครัว<br>- ลาปฏิบัติธรรมทางศาสนาตามธรรมเนียมปฏิบัติ<br>- ลาเข้าพิธีสมรส จัดงานสมรส งานบุญ ของบุคคลในครอบครัว<br>- ลาไปจัดงานศพของบุคคลในครอบครัว<br><u>บุคคลในครอบครัว หมายถึง พ่อ แม่ สามี/ภรรยา บุตร</u></div>
    <div class="footer-code">HR-018/PM-HR-01/แก้ไขเมื่อ 20-06-67</div>`;
}
function renderAll(){ renderDashboard(); renderRecords(); renderPrintSelect(); renderPrint(); }
function exportJson(){
  const blob = new Blob([JSON.stringify(records,null,2)], {type:'application/json'}); downloadBlob(blob, 'hr018-leave-records.json');
}
function exportCsv(){
  const cols = ['docDate','employeeName','position','department','leaveType','reason','startDate','endDate','leaveDays','leaveHours','approvalStatus'];
  const csv = [cols.join(',')].concat(records.map(r => cols.map(c => '"' + String(r[c] ?? '').replace(/"/g,'""') + '"').join(','))).join('\n');
  downloadBlob(new Blob(['\ufeff' + csv], {type:'text/csv;charset=utf-8'}), 'hr018-leave-records.csv');
}
function downloadBlob(blob, name){ const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href); }

document.addEventListener('DOMContentLoaded', () => {
  initSubstituteInputs(); setFormData({}); renderAll();
  document.querySelectorAll('.nav-btn').forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));
  document.querySelectorAll('[data-jump="form"], #btnNew').forEach(btn => btn.addEventListener('click', () => { resetForm(); switchView('form'); }));
  $('leaveForm').addEventListener('submit', saveForm);
  $('btnReset').addEventListener('click', resetForm);
  $('startDate').addEventListener('change', calculateCurrentDays); $('endDate').addEventListener('change', calculateCurrentDays);
  $('searchBox').addEventListener('input', renderRecords);
  $('printRecordSelect').addEventListener('change', e => { currentPrintId = e.target.value; renderPrint(); });
  $('btnEditSelected').addEventListener('click', () => currentPrintId && editRecord(currentPrintId));
  $('btnPrintFromForm').addEventListener('click', () => { const temp = getFormData(); const idx = records.findIndex(r => r.id === temp.id); if(idx >= 0) records[idx] = temp; else records.unshift(temp); saveRecords(); currentPrintId = temp.id; renderAll(); switchView('print'); });
  $('btnExportJson').addEventListener('click', exportJson); $('btnExportCsv').addEventListener('click', exportCsv);
});
window.editRecord = editRecord; window.deleteRecord = deleteRecord; window.duplicateRecord = duplicateRecord; window.switchView = switchView;

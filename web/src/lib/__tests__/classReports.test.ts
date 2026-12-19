import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClassReportDetails } from '@/components/class-reports/ClassReportDetails';
import { reportDuration } from '@/lib/reportDuration';
import type { ClassReport, ExerciseEnergy } from '@/services/classReports';

const preference = vi.hoisted(() => ({language: 'en'}));
vi.mock('@/components/account/LanguagePreferenceProvider', () => ({
  useAppLanguage: () => preference.language,
}));
afterEach(() => { preference.language = 'en'; });
const report: ClassReport = {
  public_id:'report',published_at:'2026-09-30T00:00:00Z',is_latest:true,title:'Basketball',class_name:'Class',held_on:'2026-09-30',timezone:'Australia/Sydney',lesson_public_id:'lesson',lesson_version:2,student_name:'Alex',attendance:'present',report_kind:'training_record',total_minutes:'30',notes:null,lesson_notes:null,
  items:[{name:'Ball handling',actual_minutes:'30',minutes:'30',notes:null}],profile:null,profile_status:'missing_at_lesson_date',nutrition:{status:'rules_pending',rule_version:null,energy_kcal:null,meals:null},
};
const energy:ExerciseEnergy = {
  status:'complete',total_kcal:180,known_subtotal_kcal:180,unrounded_subtotal_kcal:'179.7',
  missing_items:0,methods:['youth_mety'],basis:'gross',rule_version:'exercise-v1',mapping_version:'activities-v1',rounding_version:'kcal-v1',
  items:[{status:'complete',method:'youth_mety',gross_kcal:180,unrounded_kcal:'179.7',reason:null,inputs:{minutes:'30'},
    source:{title:'NCCOR Youth Compendium',url:'https://www.nccor.org/tools/youthcompendium/',activity_code:'basketball',description:'Basketball activity',age_group:'10–12'}}],
};

describe('class records distinguish frozen training and estimates',()=>{
  it('shows actual participation and explicitly unavailable calories',()=>{
    const html=renderToStaticMarkup(createElement(ClassReportDetails,{report}));
    expect(html).toContain('30 minutes participated');
    expect(html).toContain('This publication did not include an energy estimate');
    expect(html).toContain('No measurements were available');
    expect(html).not.toContain('0 kcal');
  });
  it('absence is an attendance record without activity expenditure',()=>{
    const html=renderToStaticMarkup(createElement(ClassReportDetails,{report:{...report,attendance:'absent',report_kind:'attendance_only',total_minutes:'0'}}));
    expect(html).toContain('Attendance record only');
    expect(html).not.toContain('Ball handling');
    expect(html).not.toContain('Training energy estimate');
  });
  it('labels old publications rather than presenting them as current',()=>{
    const html=renderToStaticMarkup(createElement(ClassReportDetails,{report:{...report,is_latest:false}}));
    expect(html).toContain('Historical version');
  });
  it('shows complete training-period energy and its child source without meal targets',()=>{
    const html=renderToStaticMarkup(createElement(ClassReportDetails,{report:{...report,exercise_energy:energy}}));
    expect(html).toContain('≈ 180 kcal');
    expect(html).toContain('including resting');
    expect(html).toContain('Children’s activity reference');
    expect(html).toContain('NCCOR Youth Compendium');
    expect(html).toContain('Age group 10–12');
    expect(html).toContain('href="/foods"');
    expect(html).not.toContain('kcal / day');
    expect(html).not.toContain('Breakfast');
  });
  it('presents incomplete activity estimates as a known subtotal',()=>{
    const partial:ExerciseEnergy = {...energy,status:'partial',total_kcal:null,missing_items:1,
      items:[...energy.items,{status:'unavailable',method:null,gross_kcal:null,unrounded_kcal:null,source:null,inputs:{},reason:'Activity standard was not selected.'}]};
    const html=renderToStaticMarkup(createElement(ClassReportDetails,{report:{...report,items:[...report.items,{name:'Custom practice',actual_minutes:'10',minutes:'10',notes:null}],exercise_energy:partial}}));
    expect(html).toContain('Known subtotal ≈ 180 kcal');
    expect(html).toContain('1 activity without a complete estimate');
    expect(html).toContain('Activity standard was not selected');
    expect(html).toContain('Not estimated');
    expect(html).not.toMatch(/≈\s*0 kcal/);
  });
  it('marks analogy and general references as approximations',()=>{
    for (const method of ['youth_analogy','generic_met_approximation'] as const) {
      const approximate:ExerciseEnergy={...energy,methods:[method],items:[{...energy.items[0],method}]};
      const html=renderToStaticMarkup(createElement(ClassReportDetails,{report:{...report,exercise_energy:approximate}}));
      expect(html.toLowerCase()).toContain(method === 'youth_analogy' ? 'approximate match' : 'approximation');
    }
  });
  it('does not turn missing measurements or unavailable results into zero',()=>{
    const unavailable:ExerciseEnergy={...energy,status:'unavailable',total_kcal:null,known_subtotal_kcal:null,missing_items:1,methods:[],items:[{...energy.items[0],method:null,gross_kcal:null,source:null,reason:'Body measurements unavailable.'}]};
    const html=renderToStaticMarkup(createElement(ClassReportDetails,{report:{...report,exercise_energy:unavailable}}));
    expect(html).toContain('Energy estimate unavailable');
    expect(html).toContain('Body measurements unavailable');
    expect(html).not.toContain('0 kcal');
  });

  it('shows recorded and class seconds in both languages and rounds only for display', () => {
    const record = {
      ...report, total_minutes: '0.333333', attendance: 'partial' as const,
      items: [{...report.items[0], minutes: '0.333333', actual_minutes: '1.666667'}],
    };
    const view = createElement(ClassReportDetails, {report: record});
    const html = renderToStaticMarkup(view);
    expect(html).toContain('20 sec participated');
    expect(html).toContain('1 min 40 sec in class');
    expect(html).not.toContain('0.333333');
    expect(html).toContain('20% of class minutes');
    preference.language = 'zh-CN';
    const chinese = renderToStaticMarkup(view);
    expect(chinese).toContain('参与 20 秒');
    expect(chinese).toContain('课堂总时长 1 分 40 秒');
    expect(reportDuration('0.999999', false)).toEqual({whole: 1, label: '1 minute', short: '1 min'});
    expect(reportDuration('0', true).label).toBe('0 分钟');
    expect(reportDuration('0.016667', false).label).toBe('1 sec');
  });

  it('shows the web match with a clickable reference and keeps the youth calculation source', () => {
    const url = 'https://pacompendium.com/conditioning-exercise/';
    const exercise: ExerciseEnergy = {
      ...energy, methods: ['youth_analogy'],
      items: [{...energy.items[0], match_type: 'web', method: 'youth_analogy',
        mapping_basis: 'similar_activity', standard_name: '俯卧撑', standard_name_en: 'Push-ups', lookup_url: url}],
    };
    const view = createElement(ClassReportDetails, {report: {...report, exercise_energy: exercise}});
    const html = renderToStaticMarkup(view);
    expect(html).toContain('Approximate web match · Push-ups');
    expect(html.split('<details')[0]).toContain(`href="${url}"`);
    expect(html).toContain('NCCOR Youth Compendium');
    expect(html).toContain('href="https://www.nccor.org/tools/youthcompendium/"');
    preference.language = 'zh-CN';
    expect(renderToStaticMarkup(view)).toContain('联网近似匹配 · 俯卧撑');
    exercise.items[0].lookup_url = 'https://pacompendium.com.example.org/fake';
    expect(renderToStaticMarkup(view)).not.toContain('example.org');
  });

  it('distinguishes local and coach matches from online approximations', () => {
    for (const match_type of ['manual', 'local'] as const) {
      const exercise: ExerciseEnergy = {
        ...energy, items: [{...energy.items[0], match_type, standard_name_en: 'Ball drills', mapping_basis: 'similar_activity'}],
      };
      const html = renderToStaticMarkup(createElement(ClassReportDetails, {report: {...report, exercise_energy: exercise}}));
      expect(html).toContain(match_type === 'manual' ? 'Coach selection' : 'Automatic match');
      expect(html).toContain('Similar activity');
      expect(html).not.toContain('Approximate web match');
    }
  });

  it('translates unmatched, disabled and historical activity messages', () => {
    preference.language = 'zh-CN';
    for (const [reason, translated] of [
      ['No reliable activity match. The coach can select a standard in the session.', '未找到可靠的匹配项'],
      ['The coach turned off the estimate for this activity.', '教练已关闭这项活动的热量估算'],
      ['Choose a configured training activity; names are not used to infer a MET value.', '请选择已配置的训练项目'],
    ]) {
      const exercise: ExerciseEnergy = {
        ...energy, status: 'unavailable', total_kcal: null, methods: [], missing_items: 1,
        items: [{...energy.items[0], reason, gross_kcal: null, source: null, method: null}],
      };
      const html = renderToStaticMarkup(createElement(ClassReportDetails, {report: {...report, exercise_energy: exercise}}));
      expect(html).toContain(translated);
      expect(html).not.toContain(reason);
    }
  });
});

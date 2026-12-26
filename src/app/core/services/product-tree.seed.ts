import { Attribute, Commodity, Group, Segment, Sequence } from '../models/coding.models';

export const SEED_SEGMENTS: Segment[] = [
  { code: '01', name: 'سوخت' },
  { code: '02', name: 'قطعات یدکی' },
  { code: '03', name: 'مواد مصرفی' },
];

export const SEED_GROUPS: Group[] = [
  { code: '0101', name: 'گازوئیل', segmentCode: '01' },
  { code: '0102', name: 'بنزین', segmentCode: '01' },
  { code: '0201', name: 'موتور', segmentCode: '02' },
  { code: '0202', name: 'گیربکس', segmentCode: '02' },
  { code: '0301', name: 'روانکار', segmentCode: '03' },
  { code: '0203', name: 'اتصالات و پیچ‌ومهره', segmentCode: '02' },
];

export const SEED_COMMODITIES: Commodity[] = [
  { code: '010101', name: 'گازوئیل یورو ۴', groupCode: '0101' },
  { code: '010102', name: 'گازوئیل یورو ۵', groupCode: '0101' },
  { code: '010201', name: 'بنزین سوپر', groupCode: '0102' },
  { code: '020101', name: 'فیلتر روغن', groupCode: '0201' },
  { code: '030101', name: 'روغن موتور', groupCode: '0301' },
  { code: '020301', name: 'Bolt / پیچ', groupCode: '0203' },
  { code: '020302', name: 'Nut / مهره', groupCode: '0203' },
];

export const SEED_ATTRIBUTES: Attribute[] = [
  {
    code: '01010101',
    name: 'مخزن تانکر',
    commodityCode: '010101',
    minAmount: 1000,
    maxAmount: 30000,
    initialAmount: 8000,
    measurementUnitCode: 'LTR',
  },
  {
    code: '02010101',
    name: 'فیلتر اصلی',
    commodityCode: '020101',
    minAmount: 1,
    maxAmount: 500,
    initialAmount: 20,
    measurementUnitCode: 'PCS',
  },
  {
    code: '03010101',
    name: 'گرانروی ۱۰W-40',
    commodityCode: '030101',
    minAmount: 1,
    maxAmount: 200,
    initialAmount: 12,
    measurementUnitCode: 'KG',
  },
];

export const SEED_SEQUENCES: Sequence[] = [
  {
    code: '0101010101',
    name: 'بچ ۱۴۰۳-۰۱',
    attributeCode: '01010101',
    minAmount: 1000,
    maxAmount: 8000,
    initialAmount: 2500,
    measurementUnitCode: 'LTR',
  },
  {
    code: '0101010102',
    name: 'بچ ۱۴۰۳-۰۲',
    attributeCode: '01010101',
    minAmount: 500,
    maxAmount: 6000,
    initialAmount: 1500,
    measurementUnitCode: 'LTR',
  },
];

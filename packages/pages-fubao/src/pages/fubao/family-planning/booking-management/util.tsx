import { AnyObject, formatDate } from '@lm_fe/utils';
import { get, set } from 'lodash';
import dayjs, { Dayjs } from 'dayjs'

import React from 'react';
import {
  IModel_EarlyPregnancyCheckSurgeryType,
  IModel_EarlyPregnancySurgicalTemplate,
  IModel_FamilyPlaningSchedulingDetails,
  SModel_FamilyPlaningSchedulingDetails,
  stupidEnums,
} from '../../.stupid_model';
import { ATTENDANCE_MAP, OPERATION_ARR, OPERATION_NAME_MAP } from './constant';
import { IBooking, TabType, TAttendanceType, TMorningOrAfternoon, TOperationType } from './type';

import { BookingModalNew } from '../../.StupidModal/modals/family_planning/BookingModal/index';
import { mchcModal__ } from '@lm_fe/pages';
import { mchcLogger } from '@lm_fe/env';
import { open_签到_Modal } from './.Form1';
import { open_预约_Modal } from './.Form0';
export function handleIsBefore(date: Dayjs) {
  const today = dayjs();
  const isBefore = dayjs(formatDate(date)).diff(dayjs(formatDate(today)), 'days');
  return isBefore;
}

export function getOperationNameList(operationName: any): string[] {
  if (Array.isArray(operationName)) {
    return operationName.map((item) => String(item).trim()).filter(Boolean);
  }
  return String(operationName || '').split(/[,，]/).map((item) => item.trim()).filter(Boolean);
}

function normalizeRangeTime(value: any) {
  if (!value) return '';
  if (typeof value === 'string') {
    if (value.includes('额外增加')) return '额外增加';
    const matched = value.match(/^(\d{1,2}):(\d{2})/);
    return matched ? `${matched[1].padStart(2, '0')}:${matched[2]}` : value;
  }
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format('HH:mm') : '';
}

export function getAppointmentTimeRangeText(data?: Partial<IModel_EarlyPregnancyCheckSurgeryType>): string {
  if (!data) return '';
  const rawStart = (data as any)._appointmentTimeRangeStart ?? data.appointmentTimeRangeStart;
  const rawEnd = (data as any)._appointmentTimeRangeEnd ?? data.appointmentTimeRangeEnd;
  const start = normalizeRangeTime(rawStart);
  const end = normalizeRangeTime(rawEnd);
  if (start && end) {
    return start === end ? start : `${start}-${end}`;
  }
  return data.appointmentMorningOrAfternoon || '';
}

export function isAppointmentExpired(date: Dayjs, data?: Partial<IModel_EarlyPregnancyCheckSurgeryType>) {
  if (!date || !date.isValid()) return false;
  const now = dayjs();
  if (date.isBefore(now, 'day')) return true;
  if (date.isAfter(now, 'day')) return false;
  const rawEnd = (data as any)?._appointmentTimeRangeEnd ?? data?.appointmentTimeRangeEnd;
  const end = normalizeRangeTime(rawEnd);
  if (end && end !== '额外增加') {
    return now.isAfter(dayjs(`${date.format('YYYY-MM-DD')} ${end}:00`));
  }
  if (data?.appointmentMorningOrAfternoon === '上午') return now.hour() >= 12;
  if (data?.appointmentMorningOrAfternoon === '下午') return now.hour() >= 18;
  return false;
}

export function openBackfillBooking(
  appointmentDate: Dayjs,
  data: Partial<IModel_EarlyPregnancyCheckSurgeryType> = {},
  onClose = () => {},
) {
  let morningOrAfternoon = data.appointmentMorningOrAfternoon as TMorningOrAfternoon | undefined;
  if (!morningOrAfternoon) {
    const range = getAppointmentTimeRangeText(data);
    const start = range && range !== '额外增加' ? Number(range.slice(0, 2)) : NaN;
    morningOrAfternoon = start < 12 ? '上午' : '下午';
  }
  return open_预约_Modal(appointmentDate, morningOrAfternoon, { ...data, backfill: true }, onClose);
}

function getAppointmentTimeSortValue(data?: Partial<IModel_EarlyPregnancyCheckSurgeryType>) {
  const rawStart = (data as any)?._appointmentTimeRangeStart ?? data?.appointmentTimeRangeStart;
  const value = normalizeRangeTime(rawStart);
  if (value === '额外增加') return '99:99';
  if (value) return value;
  if (data?.appointmentMorningOrAfternoon === '上午') return '00:00';
  if (data?.appointmentMorningOrAfternoon === '下午') return '12:00';
  return '99:99';
}

export function sortBookingData<T extends { data?: any; appointmentDate?: Dayjs }>(bookings: T[]): T[] {
  return [...bookings].sort((left, right) => {
    const dateDiff = Number(left.appointmentDate?.valueOf?.() || 0) - Number(right.appointmentDate?.valueOf?.() || 0);
    if (dateDiff !== 0) return dateDiff;
    const timeDiff = getAppointmentTimeSortValue(left.data).localeCompare(getAppointmentTimeSortValue(right.data));
    if (timeDiff !== 0) return timeDiff;
    const leftCreated = String((left.data as any).appointmentTime || (left.data as any).createdDate || '');
    const rightCreated = String((right.data as any).appointmentTime || (right.data as any).createdDate || '');
    const createdDiff = leftCreated.localeCompare(rightCreated);
    if (createdDiff !== 0) return createdDiff;
    return Number((left.data as any).id || 0) - Number((right.data as any).id || 0);
  });
}

function escapePrintHtml(value: any) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const appointmentStatusText: { [x: number]: string } = {
  0: '超时',
  1: '待预约',
  2: '待签到',
  3: '已签到',
  4: '已完成',
};

export function printDailyAppointmentList(date: Dayjs, bookings: IBooking[]) {
  const dayBookings = sortBookingData(bookings.filter((item) => item.appointmentDate?.isSame(date, 'day')));
  const rows = dayBookings.map((item, index) => {
    const data: any = item.data || {};
    return `<tr>
      <td>${index + 1}</td>
      <td>${escapePrintHtml(getAppointmentTimeRangeText(data))}</td>
      <td>${escapePrintHtml(data.name)}</td>
      <td>${escapePrintHtml(data.telephone)}</td>
      <td>${escapePrintHtml(getOperationNameList(data.operationName).join('、'))}</td>
      <td>${escapePrintHtml(appointmentStatusText[data.progressStatus] || '')}</td>
    </tr>`;
  }).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8" /><title>${date.format('YYYY-MM-DD')} 预约清单</title>
    <style>
      body { font-family: "Microsoft YaHei", Arial, sans-serif; padding: 24px; color: #222; }
      h1 { text-align: center; font-size: 24px; margin-bottom: 20px; }
      table { width: 100%; border-collapse: collapse; font-size: 14px; }
      th, td { border: 1px solid #888; padding: 8px; text-align: center; }
      th { background: #f2f2f2; }
    </style></head>
    <body>
      <h1>${date.format('YYYY年MM月DD日')} 预约清单</h1>
      <table>
        <thead><tr><th>序号</th><th>预约时间段</th><th>姓名</th><th>联系电话</th><th>预约项目</th><th>状态</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="6">当天暂无预约</td></tr>'}</tbody>
      </table>
    </body></html>`;
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const printWindow = iframe.contentWindow;
  if (!printWindow) {
    document.body.removeChild(iframe);
    return;
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  setTimeout(() => {
    printWindow.focus();
    printWindow.print();
    setTimeout(() => document.body.removeChild(iframe), 1000);
  }, 100);
}

export function getResidue(
  activeOperationType: Set<TOperationType>,
  scheduleDataOfThisDay?: IModel_FamilyPlaningSchedulingDetails,
) {
  let isOpen = true;
  let obj = {};
  let flagArr = [];
  if (!scheduleDataOfThisDay) return { isOpen: false };
  if (activeOperationType.size) {
    for (let item of activeOperationType) {
      // 遍历Set
      const key = OPERATION_NAME_MAP[item];
      const residueNum = get(scheduleDataOfThisDay, `${key}ResidueNum`); //剩余号源数
      let flag = true;
      if (residueNum === 0 || !get(scheduleDataOfThisDay, `${key}`)) {
        flag = false;
      }
      flagArr.push(flag);
      if (get(scheduleDataOfThisDay, `${key}`)) {
        set(obj, key, residueNum);
      }
    }
  }

  if (flagArr.length > 0) {
    if (flagArr.includes(true)) {
      isOpen = true;
    } else {
      isOpen = false;
    }
  }

  return { isOpen, ...obj };
}

export function getOperationNum(config?: IModel_FamilyPlaningSchedulingDetails, operationName?: string, templates?: IModel_EarlyPregnancySurgicalTemplate[]) {
  mchcLogger.log('getOperationNum', config, operationName)
  const field_name = templates?.find(_ => _.operationName === operationName)?.schedulingField
  if (!config) return { all: 0, reserved: 0, isOpen: false, left: 0 };
  if (!field_name)
    return {
      all: config.totalNumOfDay,
      reserved: config.totalReservationNumOfDay,
      left: config.totalNumOfDay - config.totalReservationNumOfDay,
      isOpen: !!config.openReservation,
    };
  let _conf: AnyObject = config
  const all: number = _conf[`${field_name}Num`] || 0;
  const reserved: number = _conf[`${field_name}ReservationNum`] || 0;
  const result = { all, reserved, left: all - reserved, isOpen: !!_conf[field_name] }
  mchcLogger.log('getOperationNum', config, field_name, result)

  return result
}
export function getOperationOpenStatusAndNum(
  type: TOperationType,
  todaySetting?: IModel_FamilyPlaningSchedulingDetails,
): number[] {
  if (!todaySetting) return [0, 5, 5];
  const key = OPERATION_NAME_MAP[type];
  const num = todaySetting[`${key}Num`];

  return [todaySetting[key], num, todaySetting.totalNumOfDay];
}
export function sortByAppointmentDate(data: IModel_EarlyPregnancyCheckSurgeryType[]) {
  return data.sort((a, b) => +(a.appointmentDate?.toDate() ?? 0) - +(b.appointmentDate?.toDate() ?? 0));
}
export function getAttendanceOfThisDay(todaySetting?: IModel_FamilyPlaningSchedulingDetails): TAttendanceType {
  if (!todaySetting) return '休息';
  return ATTENDANCE_MAP[todaySetting.attendanceSet];
}

export function findOperationCol(type: TOperationType) {
  return OPERATION_ARR.findIndex((_) => _ === type);
}

export function findColOperation(col: number) {
  return OPERATION_ARR[col];
}

export function findAppointmentOfThisDay(
  data: Partial<IModel_EarlyPregnancyCheckSurgeryType>[],
  type: TOperationType,
  appointmentDate: Dayjs,
) {
  const thiDayData = data.filter((_) => appointmentDate.isSame(_.appointmentDate, 'day'));
  return thiDayData.filter((_) => _.operationName === type);
}
export function checkDisabledHalfDay(scheduleData?: IModel_FamilyPlaningSchedulingDetails, type?: TMorningOrAfternoon) {
  if (!scheduleData || !type) return true;
  const { schedulingDate } = scheduleData;
  const attendency = getAttendanceOfThisDay(scheduleData);
  const now = dayjs()
  const isSameOrAfter = schedulingDate.isSame(now, 'day') || schedulingDate.isAfter(now, 'day')
  if (!isSameOrAfter) return true;
  if (schedulingDate.isSame(dayjs(), 'day') && type === '上午' && dayjs().hour() >= 12) return true;
  const opposite: TMorningOrAfternoon = type === '上午' ? '下午' : '上午';
  return (
    attendency === '休息' ||
    attendency === opposite ||
    ((type === '上午' ? scheduleData?.morningReservationNum : scheduleData?.afternoonReservationNum) ?? 0) >= 25
  );
}

/**
 * 当前日期是否为当天下午。
 */
export function isTodayAfternoon(date: Dayjs, type?: TMorningOrAfternoon) {
  if (!date || !type) return false;
  const now = dayjs();
  return date.isSame(now, 'day') && type === '下午' && now.hour() >= 12;
}

/**
 * 是否可以走补录入口：
 * 1. 日期已经过期（昨天、当天上午已过等）；
 * 2. 当天下午已经进入下午时段，且常规排班被禁用（未开放/已满/无排班），
 *    此时不直接禁用鼠标，而是允许补录。
 */
export function canBackfillHalfDay(
  date: Dayjs,
  type?: TMorningOrAfternoon,
  scheduleData?: IModel_FamilyPlaningSchedulingDetails,
  residueOpen = true,
) {
  if (!date || !type) return false;
  if (isAppointmentExpired(date, { appointmentMorningOrAfternoon: type })) return true;
  if (!isTodayAfternoon(date, type)) return false;
  return checkDisabledHalfDay(scheduleData, type) || !residueOpen;
}
export function getWeekStartEnd(date: Dayjs) {
  return [date.startOf('week'), date.endOf('week')];
}

export function getMonthStartEnd(date: Dayjs) {
  const startDayOfWeek = date.clone().subtract(date.date() - 1, 'days');
  const endDayOfWeek = startDayOfWeek.clone().add(date.daysInMonth() - 1, 'day');
  return [startDayOfWeek, endDayOfWeek];
}
export function getYearStartEnd(date: Dayjs) {
  const result = [date.clone().startOf('year'), date.clone().endOf('year')];
  return result;
}
export const getSchedulingData = (() => {
  const allSchedulingData = {};
  return function _getSchedulingData(date: Dayjs) {
    const dateStr = date.format('YYYY-MM-DD');
    const data = allSchedulingData[dateStr];
    return new Promise<IModel_FamilyPlaningSchedulingDetails | undefined>((res, rej) => {
      if (data && false) {
        res(data);
      } else {
        SModel_FamilyPlaningSchedulingDetails.getList({
          params: {
            schedulingDate: date,
          },
        }).then((_) => {
          const target = _[0];
          if (target) {
            allSchedulingData[dateStr] = target;
            res(target);
          } else {
            res(undefined);
          }
        });
      }
    });
  };
})();
export function getTimeFrame(mode: TabType, selectMoment: Dayjs) {
  let start: Dayjs, end: Dayjs;
  if (mode === 'day') {
    start = selectMoment;
    end = selectMoment;
  } else if (mode === 'week') {
    const [_start, _end] = getWeekStartEnd(selectMoment);
    start = _start;
    end = _end;
  } else {
    const [_start, _end] = getMonthStartEnd(selectMoment);
    start = _start.subtract(7, 'day');
    end = _end.add(7, 'day');
    start = _start;
    end = _end;
  }
  return { start, end };
}

export function findOperationColor(colorList: IModel_EarlyPregnancySurgicalTemplate[], operationName?: TOperationType | any) {
  const names = getOperationNameList(operationName);
  const target = colorList.find((_) => names.includes(_.operationName)) || colorList[0];
  return target ? [target.backgroundColor, target.fontColor] : ['#fff', '#000'];
}

export function openBookingModal(
  appointmentDate: Dayjs,
  appointmentMorningOrAfternoon: TMorningOrAfternoon,
  data: Partial<IModel_EarlyPregnancyCheckSurgeryType> = {},
  onClose = () => { },
  stepNumber?: number,
) {


  mchcModal__.open('test', {
    onClose,
    width: '70vw',
    modal_data: {
      content: <BookingModalNew
        step={
          stepNumber === 0 || stepNumber === 1
            ? stepNumber
            : data.id
              ? data.progressStatus === stupidEnums.EarlyPregnancyCheckSurgeryType.progressStatus.getValue('已签到') ||
                data.progressStatus === stupidEnums.EarlyPregnancyCheckSurgeryType.progressStatus.getValue('已完成')
                ? 0
                : 1
              : 0}
        data={{
          ...data,
          appointmentMorningOrAfternoon,
          appointmentDate,
        }} />
    }
  })

  // stupidModal.open('BookingModal', {
  //   onClose,
  //   modalData: {
  //     step:
  //       stepNumber === 0 || stepNumber === 1
  //         ? stepNumber
  //         : data.id
  //           ? data.progressStatus === stupidEnums.EarlyPregnancyCheckSurgeryType.progressStatus.getValue('已签到') ||
  //             data.progressStatus === stupidEnums.EarlyPregnancyCheckSurgeryType.progressStatus.getValue('已完成')
  //             ? 0
  //             : 1
  //           : 0,
  //     data: {
  //       ...data,
  //       appointmentMorningOrAfternoon,
  //       appointmentDate,
  //     },
  //   },
  // });
}
export function open_booking(
  appointmentDate: Dayjs,
  appointmentMorningOrAfternoon: TMorningOrAfternoon,
  data: Partial<IModel_EarlyPregnancyCheckSurgeryType> = {},
  onClose = () => { },
) {
  const status = data.progressStatus
  if (!status || status === 1)
    return open_预约_Modal(
      appointmentDate,
      appointmentMorningOrAfternoon,
      data,
      onClose,
    );
  if (status >= 2)
    return open_签到_Modal(
      appointmentDate,
      appointmentMorningOrAfternoon,
      data,
      onClose,
    );
}

import { mchcLogger, rt_ctx } from '@lm_fe/env';
const ctx = rt_ctx;

import { MyFormSectionForm } from '@lm_fe/components_m';
import { BF_Wrap2 } from '@lm_fe/pages';
import { AnyObject, safeExec } from '@lm_fe/utils';
import React, { useEffect } from 'react';

import { Form } from 'antd';
import { IModel_EarlyPregnancyCheckSurgeryType } from 'src/pages/fubao/.stupid_model';
import {
  bookingFormHelpers,
  getLatestAppointmentTimeSlotSummary,
  refreshAppointmentTimeSlotOptions,
  splitOperationNameValues,
} from '../time-slot';
import localFormConfig from './form_config0';

interface IProps {
  data?: Partial<IModel_EarlyPregnancyCheckSurgeryType>;
}

function prepareTableColumns(columns: any, isBackfill: boolean): any {
  if (!Array.isArray(columns)) return columns;
  return columns.map((column) => {
    if (!column || typeof column !== 'object') return column;
    const next = { ...column };
    if (next.name === 'appointmentTimeSlotValues') {
      const configuredPlaceholder = next.inputProps?.maxTagPlaceholder;
      next.inputProps = {
        ...next.inputProps,
        maxTagCount: 0,
        maxTagPlaceholder: typeof configuredPlaceholder === 'function'
          ? configuredPlaceholder
          : () => getLatestAppointmentTimeSlotSummary() || '',
      };
    }
    if (next.inputType === 'MyButton' && isBackfill) {
      next.inputProps = { ...next.inputProps, btn_text: '补录' };
    }
    if (Array.isArray(next.children)) {
      next.children = prepareTableColumns(next.children, isBackfill);
    }
    if (Array.isArray(next.fields)) {
      next.fields = prepareTableColumns(next.fields, isBackfill);
    }
    return next;
  });
}

const Form0 = function Form0({ data }: IProps) {
  const [form] = Form.useForm();
  const isBackfill = !!data?.backfill;
  const { Wrap, config } = BF_Wrap2(
    {
      default_conf: {
        title: '妇科专病-手术预约弹窗-手术预约',
        tableColumns: localFormConfig,
      },
    },
    {
      bookingHelpers: bookingFormHelpers,
      backfill: isBackfill,
      mode: isBackfill ? 'backfill' : 'appointment',
    },
  );

  function prepareFormData(source?: AnyObject) {
    const formData: AnyObject = { ...(source || {}) };
    const schedulingDate = ctx.utils.formatDate(formData.appointmentDate || undefined);
    const operationNameList = splitOperationNameValues(formData.operationNameList || formData.operationName);
    formData.operationName = operationNameList.join(',');
    formData.appointmentPeople = formData.appointmentPeople || ctx.mchcEnv.user_data.firstName;
    formData.registrationDate = ctx.utils.formatDate(formData.registrationDate || undefined);
    formData.admissionTime = ctx.utils.formatDate(formData.admissionTime || undefined);
    const params = { 'schedulingDate.equals': schedulingDate };

    setTimeout(() => {
      ctx.request.get('/api/family/planning/getOpenSurgicalBySchedulingDate', { params, unboxing: true }).then(res => {
        const options = ctx.utils.expect_array(res.data);
        ctx.mchcEvent.emit('my_form', {
          type: 'item',
          name: 'operationNameList',
          action: 'set_options',
          data: options.map((value: string) => ({ value, label: value })),
        });
      });
      const currentOperationNames = splitOperationNameValues(
        form.getFieldValue('operationNameList') || form.getFieldValue('operationName') || operationNameList,
      );
      const currentDate = form.getFieldValue('appointmentDate') || formData.appointmentDate;
      refreshAppointmentTimeSlotOptions(form, currentDate, currentOperationNames, form.getFieldValue('id') || formData.id);
      ctx.mchcEvent.emit('custom_msg', {
        type: 'ts',
        data: { operationName: currentOperationNames.join(','), schedulingDate },
      });
    }, 600);

    return formData;
  }

  function setFormData(formData?: AnyObject) {
    if (!formData) return;
    const operationNameList = splitOperationNameValues(formData.operationNameList || formData.operationName);
    form.setFieldsValue({
      ...formData,
      operationNameList: operationNameList.join(','),
    });
    if (formData.id || data?.id) {
      refreshAppointmentTimeSlotOptions(form, formData.appointmentDate, operationNameList, formData.id || data?.id);
    }
  }

  useEffect(() => {
    if (!data || !config) return;
    bookingFormHelpers.setLatestAppointmentTimeSlotSummary('');
    const timer = setTimeout(() => {
      try {
        const source = { ...data };
        const configured = safeExec(config?.handleBeforePopup, source) ?? source;
        setFormData(prepareFormData(configured));
      } catch (e) {
        mchcLogger.log('prepare booking data failed', e);
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [data, config]);

  const tableColumns = prepareTableColumns(config?.tableColumns, isBackfill);

  return (
    <div>
      <Wrap>
        <MyFormSectionForm form={form} formDescriptions={tableColumns} />
      </Wrap>
    </div>
  );
};

export default Form0;

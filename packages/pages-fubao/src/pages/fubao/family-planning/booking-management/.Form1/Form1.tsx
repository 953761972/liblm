import { mchcLogger, rt_ctx } from '@lm_fe/env';
const ctx = rt_ctx;

import { MyFormSectionForm } from '@lm_fe/components_m';
import { BF_Wrap2 } from '@lm_fe/pages';
import { AnyObject, safeExec } from '@lm_fe/utils';
import React, { useEffect } from 'react';

import { Form } from 'antd';
import { IModel_EarlyPregnancyCheckSurgeryType } from '../../../.stupid_model';
import { getAppointmentTimeRangeText } from '../util';
import localFormConfig from './form_config1';

interface IProps {
  data?: Partial<IModel_EarlyPregnancyCheckSurgeryType>;
}

const Form1 = function Form1({ data }: IProps) {
  const [form] = Form.useForm();
  const { Wrap, config } = BF_Wrap2(
    {
      default_conf: {
        title: '妇科专病-手术预约弹窗-术前签到',
        tableColumns: localFormConfig,
      },
    },
    {
      mode: 'checkin',
    },
  );

  function prepareFormData(source?: AnyObject) {
    const formData: AnyObject = { ...(source || {}) };
    formData.signInRegistrant = formData.signInRegistrant || ctx.mchcEnv.user_data.firstName;
    formData.signInTime = ctx.utils.formatDate(formData.signInTime || undefined);
    return formData;
  }

  function setFormData(formData?: AnyObject) {
    if (!formData) return;
    form.setFieldsValue({
      ...formData,
      appointmentTimeRangeText: getAppointmentTimeRangeText(formData),
    });
  }

  useEffect(() => {
    if (!data || !config) return;
    const timer = setTimeout(() => {
      try {
        const source = { ...data };
        const configured = safeExec(config?.handleBeforePopup, source) ?? source;
        setFormData(prepareFormData(configured));
      } catch (e) {
        mchcLogger.log('prepare check-in data failed', e);
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [data, config]);

  return (
    <div>
      <Wrap>
        <MyFormSectionForm form={form} formDescriptions={config?.tableColumns} />
      </Wrap>
    </div>
  );
};

export default Form1;

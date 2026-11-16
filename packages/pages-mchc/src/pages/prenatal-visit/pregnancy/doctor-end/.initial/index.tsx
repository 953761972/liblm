import { lazy } from "react";
import React, { useEffect, useState } from 'react'
const DoctorEnd_Initial_ = lazy(() => import('./DoctorEnd_Initial'))
const VerticalIndex = lazy(() => import('./verticalIndex'))
import { DIAGNOSIS_TAB_KEY, IDoctorEnd_InitialProps } from './DoctorEnd_Initial'
import { use_provoke } from "@lm_fe/provoke";
import { mchcUtils } from "@lm_fe/env";
import { SMchc_Doctor } from "@lm_fe/service";
import { get } from "lodash";

export function DoctorEnd_Initial(props: IDoctorEnd_InitialProps) {
  const { 医生端_首检病历垂直风格 } = use_provoke(s => s.config)
  const pregnancyId = mchcUtils.single_id(props)
  const [defaultTabKey, setDefaultTabKey] = useState<string>()

  useEffect(() => {
    let cancelled = false
    // 现病史的初诊日期不为空时，打开页面自动跳转到「诊断处理」
    SMchc_Doctor.getFirstVisitPresentmh_out(pregnancyId)
      .then((res) => {
        if (!cancelled && get(res, 'visitDate')) {
          setDefaultTabKey(DIAGNOSIS_TAB_KEY)
        }
      })
      .catch(() => { })
    return () => {
      cancelled = true
    }
  }, [pregnancyId])

  if (医生端_首检病历垂直风格)
    return <VerticalIndex  {...props} />

  return <DoctorEnd_Initial_  {...props} defaultTabKey={defaultTabKey} />
}

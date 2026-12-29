import { lazy } from "react";
import { IModel_EarlyPregnancyCheckSurgeryType } from "../../../.stupid_model";
import { TMorningOrAfternoon } from "../type";
import { Dayjs } from "@lm_fe/utils";
import { mchcModal__ } from "@lm_fe/pages";
import React from "react";
const Form1 = lazy(() => import('./Form1'))

export function open_签到_Modal(
    appointmentDate: Dayjs,
    appointmentMorningOrAfternoon: TMorningOrAfternoon,
    data: Partial<IModel_EarlyPregnancyCheckSurgeryType> = {},
    cb = () => { },
) {
    const status = Number(data?.progressStatus);
    const title = status === 3
        ? '已签到'
        : status === 2
            ? '待签到'
            : status === 4
                ? '已完成'
                : '签到';

    mchcModal__.open('test', {
        onClose(e) {
            cb()
        },
        title,
        width: '70vw',
        styles: { body: { height: '80vh', overflow: 'auto' } },

        modal_data: {
            content: <Form1

                data={{
                    ...data,
                    appointmentMorningOrAfternoon,
                    appointmentDate,
                }} />
        }
    })
}
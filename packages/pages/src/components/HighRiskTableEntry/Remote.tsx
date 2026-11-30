import { MyIcon } from '@lm_fe/components';
import { mchcEvent } from '@lm_fe/env';
import { expect_array, get, request } from '@lm_fe/utils';
import { Space, Tag } from 'antd';
import React, { useEffect, useState } from 'react';
import { mchcModal__ } from 'src/modals';
import { IHighRiskTableEntryProps } from './utils';
interface IRemoteItem {
    "entityObjectCode": string
    "entityObjectName": string
    "sum": number
    "highRiskLevel": string
    "highRiskColor": string
    "isFilled": boolean
}
export function HighRiskTableEntryRemote(props: IHighRiskTableEntryProps) {
    const { headerInfo, type } = props
    const id = get(headerInfo, 'id')
    const [list, set_list] = useState<IRemoteItem[]>([])
    useEffect(() => {

        fetch_data()
        return () => {

        }
    }, [])
    function fetch_data() {
        request
            .get('/api/assessments/getAllAssessmentResults', { params: { pregnancyId: id, type } })
            .then(res => set_list(expect_array(res.data)))
    }

    return <Space wrap >
        {
            list.map((ext, idx) => {
                return <Tag
                    style={{ cursor: 'pointer' }}
                    color={ext.highRiskColor}
                    icon={ext.isFilled ? <MyIcon value='CheckOutlined' /> : null}
                    onClick={() => {
                        mchcModal__.open('拓展量表', {
                            onClose(status) {
                                fetch_data()
                                mchcEvent.emit('outpatient', { type: '刷新头部' })
                            },
                            modal_data: {
                                headerInfo,
                                ext: { value: ext.entityObjectCode, label: ext.entityObjectName },
                            }
                        })
                    }}
                >
                    {ext.entityObjectName}
                    {/* {ext.entityObjectName}{ext.sum ? `(${ext.sum})` : ''} */}

                </Tag>
            })
        }
    </Space>
}

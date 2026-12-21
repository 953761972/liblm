import { ImportOutlined } from '@ant-design/icons'
import { BaseEditPanelFormFC, OkButton } from '@lm_fe/components_m'
import { mchcEnv, mchcLogger } from '@lm_fe/env'
import { mchcModal__ } from '@lm_fe/pages'
import { use_provoke } from '@lm_fe/provoke'
import { IMchc_TableConfig } from '@lm_fe/service'
import { AnyObject, getSearchParamsValue, request, safe_async_call } from '@lm_fe/utils'
import { Form, message } from 'antd'
import { cloneDeep, get } from 'lodash'
import React, { useEffect, useState } from 'react'

const IMPORT_MEDICAL_RECORD_API = '/api/family/planning/importEarlyPregnancyCheckSurgicalType'
const IMPORT_IDENTITY_FIELDS = [
    'id',
    'familyPlanningId',
    'familyPlanningEarlyPregnancyCheckId',
    'earlyPregnancySurgicalTemplateId',
    'earlyPregnancyCheckSurgeryTypeId',
    'deleteFlag',
    'createdBy',
    'createdDate',
    'lastModifiedBy',
    'lastModifiedDate',
    'remark',
]

function getFirstSearchParam(keys: string[]) {
    for (const key of keys) {
        const value = getSearchParamsValue(key)
        if (value != null && value.trim()) {
            return value.trim()
        }
    }
    return ''
}

function sanitizeImportedRecord(record: AnyObject) {
    const sanitized = cloneDeep(record || {})
    IMPORT_IDENTITY_FIELDS.forEach((key) => {
        delete sanitized[key]
    })
    if (get(sanitized, 'preoperativeExamination')) {
        IMPORT_IDENTITY_FIELDS.forEach((key) => {
            delete sanitized.preoperativeExamination[key]
        })
    }
    return sanitized
}

export interface IRenderContentProps {
    config?: IMchc_TableConfig
    activeItem?: AnyObject
    active_key: string
    outpatientNo: string
    familyPlanningId?: any
    onRefresh: (id: any) => void
}

export function RenderContent(props: IRenderContentProps) {
    const { config, activeItem, active_key, onRefresh, outpatientNo, familyPlanningId, idNO } = props
    const [data_cache, set_data_cache] = useState<AnyObject>()
    const [importing, setImporting] = useState(false)
    const { config: systemConfig } = use_provoke('config')

    const [form] = Form.useForm()

    useEffect(() => {
        handleInit()
        return () => {}
    }, [activeItem])

    async function handleInit() {
        let res: AnyObject = { outpatientNo }
        if (get(activeItem, 'id')) {
            res = (
                await request.get<{ data: AnyObject[] }>(
                    `/api/family/planning/getEarlyPregnancyCheckSurgicalType?id.equals=${get(
                        activeItem,
                        'id',
                    )}&operationName.equals=${get(activeItem, 'operationName')}&deleteFlag.equals=0`,
                )
            ).data.data[0]
        }
        const data = (await safe_async_call(config?.handleBeforePopup, res)) || res
        form.resetFields()
        form.setFieldsValue(data)
        set_data_cache(data)
    }

    async function handleImport() {
        const queryOutpatientNo = getFirstSearchParam(['outpatientNo', 'outpatientNO', 'outpatientno'])
        const queryIdNO = getFirstSearchParam(['idNO', 'idNo', 'idno']) || idNO
        const querySerialNo = getFirstSearchParam(['serialNo', 'serialNO', 'serialno', 'visitNO', 'visitNo', 'visitno'])
        const resolvedOutpatientNo = queryOutpatientNo || outpatientNo || ''
        const missing: string[] = []
        if (!resolvedOutpatientNo) missing.push('门诊号')
        if (!queryIdNO) missing.push('证件号')
        if (!querySerialNo) missing.push('就诊流水号')
        if (missing.length==3) {
            message.warning(`链接缺少${missing.join('、')}，无法导入病历`)
            return
        }

        setImporting(true)
        try {
            const response = await request.get<{ data: AnyObject }>(IMPORT_MEDICAL_RECORD_API, {
                params: {
                    outpatientNo: resolvedOutpatientNo,
                    idNO: queryIdNO,
                    serialNo: querySerialNo,
                },
            })
            const rawImported = get(response.data, 'data')
            if (
                !rawImported ||
                typeof rawImported !== 'object' ||
                Array.isArray(rawImported) ||
                Object.keys(rawImported).length === 0
            ) {
                message.warning('未查询到可导入的病历')
                return
            }

            const prepared = (await safe_async_call(config?.handleBeforePopup, cloneDeep(rawImported))) || rawImported
            const sanitized = sanitizeImportedRecord(prepared)
            const currentValues = form.getFieldsValue(true)
            const currentData = data_cache || {}
            const templateOperationName = get(currentValues, 'operationName') || get(currentData, 'operationName')
            if (templateOperationName) {
                sanitized.operationName = templateOperationName
            }

            const currentExam = get(currentValues, 'preoperativeExamination') || {}
            const importedExam = get(sanitized, 'preoperativeExamination') || {}
            const nextValues: AnyObject = {
                ...currentValues,
                ...sanitized,
                preoperativeExamination: {
                    ...currentExam,
                    ...importedExam,
                },
            }
            const localId = get(currentData, 'id')
            if (localId != null) {
                nextValues.id = localId
            }
            form.setFieldsValue(nextValues)

            const currentDataExam = get(currentData, 'preoperativeExamination') || {}
            const nextDataCache: AnyObject = {
                ...currentData,
                ...sanitized,
                preoperativeExamination: {
                    ...currentDataExam,
                    ...importedExam,
                },
            }
            if (localId != null) {
                nextDataCache.id = localId
            }
            const localFamilyPlanningId = get(currentData, 'familyPlanningId') ?? familyPlanningId
            if (localFamilyPlanningId != null) {
                nextDataCache.familyPlanningId = localFamilyPlanningId
            }
            if (get(currentData, 'familyPlanningEarlyPregnancyCheckId') != null) {
                nextDataCache.familyPlanningEarlyPregnancyCheckId = get(
                    currentData,
                    'familyPlanningEarlyPregnancyCheckId',
                )
            }
            if (get(currentData, 'earlyPregnancySurgicalTemplateId') != null) {
                nextDataCache.earlyPregnancySurgicalTemplateId = get(currentData, 'earlyPregnancySurgicalTemplateId')
            }
            if (get(currentDataExam, 'id') != null) {
                nextDataCache.preoperativeExamination.id = get(currentDataExam, 'id')
            }
            set_data_cache(nextDataCache)
        } catch (error) {
            mchcLogger.log('importEarlyPregnancyCheckSurgicalType error', error)
        } finally {
            setImporting(false)
        }
    }

    async function handleSubmit(values: any) {
        let params = await safe_async_call(config?.beforeSubmit, values)

        params = {
            ...data_cache,
            ...params,
        }

        let res: AnyObject
        if (get(values, 'id')) {
            // 修改
            res = await request.put('/api/family/planning/updateEarlyPregnancyCheckSurgicalType', params)
        } else {
            res = await request.post('/api/family/planning/addEarlyPregnancyCheckSurgicalType', params)
        }
        const res_data = get(res.data, 'data')
        set_data_cache(res_data)
        onRefresh(get(res_data, 'id'))
    }

    // 打印
    function handlePrint() {
        mchcModal__.open('print_modal', {
            modal_data: {
                request,
                requestData: {
                    url: '/api/family/planning/casePdfPreview',
                    resource: active_key,
                    template: '',
                    version: '',
                    note: '',
                    id: data_cache?.id,
                },
            },
        })
    }

    return (
        <BaseEditPanelFormFC
            targetLabelCol={5}
            renderExtraBtns={() =>
                (mchcEnv.is('成都市一') || mchcEnv.is('mf')) ? (
                    <OkButton
                        size="large"
                        type="primary"
                        icon={<ImportOutlined />}
                        loading={importing}
                        onClick={handleImport}
                    >
                        导入病历
                    </OkButton>
                ) : (
                    <></>
                )
            }
            print_btn_props={{ disabled: !data_cache?.id }}
            onPrint={handlePrint}
            form={form}
            formDescriptions={config?.tableColumns}
            onFinish={handleSubmit}
        />
    )
}

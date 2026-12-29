import { mchcEnv, mchcLogger } from '@lm_fe/env';
import { mchcModal__ } from '@lm_fe/pages';
import { AnyObject, isString, object_to_formData, object_to_searchparams, request } from '@lm_fe/utils';
import React, { useEffect, useRef, useState } from 'react'

import { use_provoke } from '@lm_fe/provoke';


function has_sign_id(data?: AnyObject) {
    return (
        (data?.id !== undefined && data?.id !== null && data?.id !== '') ||
        (data?.prenatalVisitId !== undefined && data?.prenatalVisitId !== null && data?.prenatalVisitId !== '')
    )
}
function is_qrcode_response(data?: AnyObject) {
    return isString(data?.data) && (data?.msg === '请扫码授权' || !!data?.qrCodeIdentity)
}

export function use_doctor_sign(type: 'prenatalVisit' | 'prenatalFVisit' | 'prenatalVisitCH' | 'caseTemplete', data_with_sign_status?: { prenatalVisitId?: any, caSignStatus?: boolean }) {

    const { 签名形式, 本地http签名地址, 本地http签名格式, 本地http签名净化, 签名方式 } = use_provoke(c => c.config)
    const is_signed = data_with_sign_status?.caSignStatus
    const is_saved = !!data_with_sign_status?.prenatalVisitId
    const [signConfirming, set_signConfirming] = useState(false)
    const signRequestingRef = useRef(false)
    const signingModalIdRef = useRef<number>()
    const signingModalDataRef = useRef<any>()

    function setSigningModalConfirming(confirming: boolean) {
        set_signConfirming(confirming)
        signRequestingRef.current = confirming
        const modalId = signingModalIdRef.current
        const modalData = signingModalDataRef.current
        if (!modalId || !modalData) return
        mchcModal__.openOne(modalId, 'box', {
            ...modalData,
            okButtonProps: { disabled: confirming, loading: confirming },
            confirmLoading: confirming,
        })
    }
    function closeModalById(modalId?: number, status?: boolean) {
        if (!modalId) return
        const modal = mchcModal__ as any
        if (typeof modal.closeOne === 'function') {
            modal.closeOne(modalId, status)
            return
        }
        modal.pop(status)
    }
    function closeSigningModalSilently() {
        const modalId = signingModalIdRef.current
        const modalData = signingModalDataRef.current
        signingModalIdRef.current = undefined
        signingModalDataRef.current = undefined
        if (!modalId) return
        if (modalData) {
            mchcModal__.openOne(modalId, 'box', { ...modalData, onClose: undefined })
        }
        closeModalById(modalId)
    }

    function format_ca_req_data(data: AnyObject) {
        if (本地http签名格式 === 'formdata') {
            return object_to_formData(data)
        }
        if (本地http签名格式 === 'searchparams') {
            return object_to_searchparams(data)
        }
        if (本地http签名格式 === 'json_formdata') {
            return JSON.stringify(data)
        }
        return data
    }
    function sign_btn_disabled() {
        if (签名形式 === 'CA签名' && is_signed) {
            return true
        }
        return false
    }
    function sign_btn_text() {
        if (签名形式 === 'CA签名' && is_signed) {
            return '已签名'
        }
        if (签名形式 === 'CA签名并保存' && is_signed) {
            return '签名并保存（已签名）'
        }

        return 签名形式
    }
    function sign_btn_hidden() {
        if (签名形式 === 'CA签名' && !is_saved) {
            return true
        }
        if (!签名形式) {
            return true
        }
        return false
    }
    useEffect(() => {


        return () => {

        }
    }, [])

    async function handle_cs_sign<T>(data: T) {
        if (!data) return Promise.reject()
        if (签名方式 === '本地http签名') {
            return handle_cs_sign_http(data)
        } else {
            return handle_cs_sign_qrcode(data)
        }
    }
    function sign_confirm() {
        if (is_signed) {
            return confirm('该记录已签名，继续操作签名将无效，需重签，是否继续？')
        }
        return true
    }
    async function handle_cs_sign_http<T>(data: T) {
        return new Promise<T>(async (resolve, reject) => {
            try {

                const params_res = await request.post('/api/ca/getParam', { type, data },)
                const params = params_res.data

                const sign_res = await request.post(本地http签名地址!, format_ca_req_data(params), { pure_req: 本地http签名净化 })
                const signData = sign_res.data

                const res = await request.post('/api/ca/sign', { type, data, signData, params },)
                mchcEnv.success('签名成功')
                resolve(res.data)
            } catch (error) {
                mchcEnv.error('签名失败')
                reject(error)
            }

        })
    }
    async function handle_cs_sign_qrcode<T>(newData: T): Promise<T> {
        if (signRequestingRef.current) {
            return Promise.reject(new Error('签名请求处理中'))
        }
        signRequestingRef.current = true
        set_signConfirming(true)
        try {
            const res = await request.post('/api/ca/sign', { type, data: newData })
            const res_data = res.data
            if (!is_qrcode_response(res_data)) {
                if (!has_sign_id(res_data)) {
                    const errorMessage = res_data.msg || '签名失败'
                    mchcEnv.error(errorMessage)
                    throw new Error(errorMessage)
                }
                mchcEnv.success('签名成功！')
                return res_data
            }

            return await new Promise<T>((resolve, reject) => {
                let stopped = false
                let confirming = false
                let modalClosed = false
                let timer: ReturnType<typeof setTimeout>
                let currentQrData = res_data
                let qrCodeIdentity = currentQrData.qrCodeIdentity
                let expiresAt = Date.now() + (Number(currentQrData.qrCodeExpireDate) || 120) * 1000
                let modalId: number | undefined

                const stopPolling = () => {
                    stopped = true
                    clearTimeout(timer)
                }
                const clearModalRefs = () => {
                    if (modalId === signingModalIdRef.current) {
                        signingModalIdRef.current = undefined
                        signingModalDataRef.current = undefined
                    }
                }
                const closePollingModal = () => {
                    stopPolling()
                    modalClosed = true
                    if (modalId) {
                        closeModalById(modalId, false)
                    } else {
                        clearModalRefs()
                        reject(new Error('已取消扫码授权'))
                    }
                }
                const showQrModal = (qrData: any) => {
                    currentQrData = qrData
                    qrCodeIdentity = qrData.qrCodeIdentity
                    expiresAt = Date.now() + (Number(qrData.qrCodeExpireDate) || 120) * 1000
                    const modalData = {
                        title: '请扫码授权',
                        okText: '已扫码授权',
                        okButtonProps: { disabled: false, loading: false },
                        confirmLoading: false,
                        onClose(status?: boolean) {
                            if (status) {
                                triggerConfirm()
                            } else {
                                modalClosed = true
                                stopPolling()
                                clearModalRefs()
                                reject(new Error('已取消扫码授权'))
                            }
                        },
                        modal_data: {
                            content: (
                                <div>
                                    <img src={`data:image/png;base64,${qrData.data}`} />
                                    <div style={{ marginTop: 8, color: '#888' }}>正在等待扫码授权...</div>
                                </div>
                            ),
                        },
                    }
                    if (modalId) {
                        modalId = mchcModal__.openOne(modalId, 'box', modalData)
                    } else {
                        modalId = mchcModal__.open('box', modalData)
                    }
                    signingModalIdRef.current = modalId
                    signingModalDataRef.current = modalData
                }
                const startPolling = () => {
                    stopped = false
                    confirming = false
                    const pollExpiresAt = expiresAt
                    const poll = async () => {
                        if (stopped || modalClosed) return
                        if (Date.now() >= pollExpiresAt) {
                            mchcEnv.error('二维码已过期，请重新发起签名')
                            closePollingModal()
                            return
                        }
                        try {
                            const query = qrCodeIdentity
                                ? `?qrCodeIdentity=${encodeURIComponent(qrCodeIdentity)}`
                                : ''
                            const statusRes = await request.get(`/api/ca/qrcode/status${query}`, {
                                showMsg: false,
                                timeout: 10000,
                            })
                            if (stopped || modalClosed) return
                            const statusData = statusRes.data
                            if (statusData?.state === 'success') {
                                mchcEnv.success('扫码授权成功')
                                triggerConfirm()
                                return
                            }
                            // 状态接口异常或返回非 waiting 时保留当前二维码，继续轮询。
                        } catch (error) {
                            if (stopped || modalClosed) return
                            // 请求超时、无响应或接口报错时保留当前弹窗，下一轮继续查询。
                        }
                        timer = setTimeout(poll, 2000)
                    }
                    timer = setTimeout(poll, 2000)
                }
                async function triggerConfirm() {
                    if (confirming || modalClosed) return
                    confirming = true
                    stopPolling()
                    setSigningModalConfirming(true)
                    try {
                        const confirmRes = await request.post('/api/ca/sign', { type, data: newData })
                        if (modalClosed) return
                        const confirmData = confirmRes.data
                        if (has_sign_id(confirmData)) {
                            mchcEnv.success('扫码签名成功')
                            modalClosed = true
                            closeSigningModalSilently()
                            resolve(confirmData)
                            return
                        }
                        if (is_qrcode_response(confirmData)) {
                            showQrModal(confirmData)
                            set_signConfirming(false)
                            startPolling()
                            return
                        }
                        const errorMessage = confirmData.msg || '签名失败'
                        mchcEnv.error(errorMessage)
                        modalClosed = true
                        closeSigningModalSilently()
                        reject(new Error(errorMessage))
                    } catch (error) {
                        if (!modalClosed) {
                            modalClosed = true
                            closeSigningModalSilently()
                        }
                        reject(error)
                    } finally {
                        set_signConfirming(false)
                    }
                }

                showQrModal(res_data)
                startPolling()
            })
        } finally {
            signRequestingRef.current = false
            set_signConfirming(false)
        }
    }

    return {
        签名形式,
        handle_cs_sign,
        sign_btn_disabled: sign_btn_disabled(),
        sign_btn_text: sign_btn_text(),
        sign_btn_hidden: sign_btn_hidden(),
        save_btn_hidden: 签名形式 === 'CA签名并保存',
        sign_confirm
    }

}

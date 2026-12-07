import { IMchc_FormDescriptions_Field } from "@lm_fe/service";
import { AnyObject } from "@lm_fe/utils";
import { ColProps } from "antd";
import type { IBF_Default } from "src/components/BF_Form/types";
import { SpinSize } from "antd/es/spin";
import { TableColumnsType } from "antd/lib";
import { ECharts } from "echarts";
import { CSSProperties } from "react";
export interface IDynConfItem {
  colProps?: ColProps
  title?: string,
  inputType?: 'tabs' | 'segs' | 'table' | 'echarts' | 'title' | 'grid' | 'iframe' | 'baselist',


  dataSource?: {
    url: string,
    method?: 'post' | 'get'
  }
  containerProps?: Partial<{
    style?: CSSProperties
    size?: SpinSize
  }>
  inputProps?: Partial<{
    table_preset?: IBF_Default,
    pagination?: false
    // items: { label: string, children: IS_Item[] }[],
    columns: TableColumnsType
    style?: CSSProperties
    size?: 'small' | 'large' | 'middle'
  }>
  children?: IDynConfItem[]

  searchConfig?: IMchc_FormDescriptions_Field[]
  hide_search?: boolean
  initialSearchValue?: () => AnyObject
  render?(data?: AnyObject, echart?: ECharts): any

}


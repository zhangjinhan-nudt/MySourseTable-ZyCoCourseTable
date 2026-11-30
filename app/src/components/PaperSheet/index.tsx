import { View, Text } from '@tarojs/components'

import type { PaperItem } from '../../constants'
import Sheet from '../Sheet'

interface PaperSheetProps {
  show: boolean
  paper: PaperItem | null
  onClose: () => void
  onCopy: (url: string) => void
}

export default function PaperSheet({ show, paper, onClose, onCopy }: PaperSheetProps) {
  return (
    <Sheet
      show={show}
      title='论文详情'
      onClose={onClose}
      footer={
        <View className='btn primary' onClick={() => paper && onCopy(paper.url)}>
          {process.env.TARO_ENV === 'h5' ? '打开论文原文' : '复制 arXiv 链接'}
        </View>
      }
    >
      {paper ? (
        <View>
          {paper.id ? <Text className='pp-meta'>推荐依据 [{paper.id}]</Text> : null}
          <Text className='pp-title'>{paper.title}</Text>
          <Text className='pp-meta'>{paper.authors}</Text>
          <Text className='pp-meta'>{paper.venue + ' · ' + paper.date + ' · ' + paper.tag}</Text>
          {paper.reason ? <View className='pp-sec'><Text className='pp-sec-title'>为什么推荐给你 · DeepSeek</Text><Text className='pp-abs'>{paper.reason}</Text></View> : null}
          <View className='pp-sec'>
            <Text className='pp-sec-title'>摘要</Text>
            <Text className='pp-abs'>{paper.abstract}</Text>
          </View>
          <View className='pp-sec'>
            <Text className='pp-sec-title'>原文</Text>
            <Text className='pp-url' onClick={() => onCopy(paper.url)}>
              {paper.url}
            </Text>
          </View>
        </View>
      ) : null}
    </Sheet>
  )
}

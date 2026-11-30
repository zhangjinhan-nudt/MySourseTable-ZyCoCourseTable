import { useEffect, useState } from 'react'
import { View, Text, Image, Input, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import Sheet from '../Sheet'
import { persistAvatar, saveProfile } from '../../utils/auth'
import type { LocalProfile } from '../../utils/auth'
import './index.scss'

interface Props { show: boolean; profile: LocalProfile; onClose: () => void; onSaved: (profile: LocalProfile) => void }
export default function ProfileSheet({ show, profile, onClose, onSaved }: Props) {
  const [nickname, setNickname] = useState('')
  const [signature, setSignature] = useState('')
  const [avatar, setAvatar] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { if (show) { setNickname(profile.nickname); setSignature(profile.signature); setAvatar(profile.avatar); setError('') } }, [show, profile])
  const chooseImage = async () => {
    try {
      const chosen = await Taro.chooseImage({ count: 1, sizeType: ['compressed'], sourceType: ['album'] })
      if (chosen.tempFilePaths[0]) { setAvatar(chosen.tempFilePaths[0]); setError('') }
    } catch (_) { /* 取消选择时保留原头像 */ }
  }
  const save = async () => {
    if (saving) return
    if (!nickname.trim()) { setError('请填写昵称'); return }
    setSaving(true); setError('')
    try {
      const nextAvatar = avatar && avatar !== profile.avatar ? await persistAvatar(avatar) : avatar
      const next = { nickname: nickname.trim().slice(0, 30), signature: signature.trim().slice(0, 60), avatar: nextAvatar }
      saveProfile(next)
      onSaved(next)
    } catch (failure) { setError(failure instanceof Error ? failure.message : '资料保存失败，请重试') }
    finally { setSaving(false) }
  }
  const avatarContent = <>{avatar ? <Image className='profile-avatar-image' src={avatar} mode='aspectFill' /> : <Text className='profile-avatar-fallback'>{nickname.slice(0, 1) || '我'}</Text>}<Text className='profile-avatar-caption'>更换头像</Text></>
  return <Sheet show={show} title='编辑个人资料' onClose={() => !saving && onClose()} footer={<><View className='btn ghost' onClick={() => !saving && onClose()}>取消</View><View className='btn primary' onClick={save}>{saving ? '保存中…' : '保存资料'}</View></>}>
    <View className='profile-avatar-row'>
      {process.env.TARO_ENV === 'weapp' ? <Button className='profile-avatar-button' openType='chooseAvatar' onChooseAvatar={event => { if (event.detail.avatarUrl) { setAvatar(event.detail.avatarUrl); setError('') } }}>{avatarContent}</Button> : <View className='profile-avatar-button' onClick={chooseImage}>{avatarContent}</View>}
      {avatar ? <View className='profile-reset-avatar' onClick={() => setAvatar('')}>移除头像</View> : null}
    </View>
    <Text className='profile-label'>昵称</Text><Input className='profile-input' type={process.env.TARO_ENV === 'weapp' ? 'nickname' : 'text'} value={nickname} maxlength={30} placeholder='输入你的昵称' onInput={event => setNickname(event.detail.value)} onBlur={event => setNickname(event.detail.value)} />
    <Text className='profile-label'>个人介绍</Text><Input className='profile-input' value={signature} maxlength={60} placeholder='例如：让课程与科研保持自己的节奏' onInput={event => setSignature(event.detail.value)} />
    {error ? <Text className='profile-error'>{error}</Text> : null}
    <Text className='profile-note'>资料保存在当前设备。头像和昵称由你主动选择，可随时修改；游客也可使用。</Text>
  </Sheet>
}

export default defineAppConfig({
  permission: {
    'scope.userLocation': { desc: '仅在你开启本地天气后，用于查询当前位置的天气和出行提醒。' }
  },
  requiredPrivateInfos: ['getLocation'],
  pages: [
    'pages/schedule/index',
    'pages/index/index',
    'pages/stats/index',
    'pages/mine/index',
    'pages/settings/index',
    'pages/courses/index'
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationStyle: 'custom',
    navigationBarBackgroundColor: '#F7F5F2',
    navigationBarTitleText: '智能课程表',
    navigationBarTextStyle: 'black'
  },
  tabBar: {
    color: '#8A909C',
    selectedColor: '#6786A7',
    backgroundColor: '#FFFFFF',
    borderStyle: 'black',
    list: [
      {
        pagePath: 'pages/schedule/index',
        text: '日程',
        iconPath: 'assets/tabbar/schedule.png',
        selectedIconPath: 'assets/tabbar/schedule_on_qingdai.png'
      },
      {
        pagePath: 'pages/index/index',
        text: '课表',
        iconPath: 'assets/tabbar/table.png',
        selectedIconPath: 'assets/tabbar/table_on_qingdai.png'
      },
      {
        pagePath: 'pages/stats/index',
        text: '统计',
        iconPath: 'assets/tabbar/stats.png',
        selectedIconPath: 'assets/tabbar/stats_on_qingdai.png'
      },
      {
        pagePath: 'pages/mine/index',
        text: '我的',
        iconPath: 'assets/tabbar/mine.png',
        selectedIconPath: 'assets/tabbar/mine_on_qingdai.png'
      }
    ]
  }
})

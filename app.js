// app.js
const AV = require('./libs/av-core-min.js');
const adapters = require('./libs/leancloud-adapters-weapp.js');

App({
  onLaunch() {
    // 初始化 LeanCloud
    this.initLeanCloud();
    
    // 展示本地存储能力
    const logs = wx.getStorageSync('logs') || []
    logs.unshift(Date.now())
    wx.setStorageSync('logs', logs)

    // 检查登录状态
    this.checkLoginStatus();
  },

  // 初始化LeanCloud
  initLeanCloud() {
    try {
      AV.setAdapters(adapters);
      // LeanCloud应用信息
      AV.init({
        appId: 'jgtT3GyCqPeWTIDfNKaNsLyO-gzGzoHsz',
        appKey: 'uyZERsgcLRLRikQXbNXbIieo',
        serverURL: 'https://jgtt3gyc.lc-cn-n1-shared.com'
      });
      console.log('LeanCloud 初始化完成');
      console.log('LeanCloud配置:', {
        appId: 'jgtT3GyCqPeWTIDfNKaNsLyO-gzGzoHsz',
        serverURL: 'https://jgtt3gyc.lc-cn-n1-shared.com'
      });
    } catch (error) {
      console.error('LeanCloud 初始化失败:', error);
    }
  },

  // 检查登录状态
  checkLoginStatus() {
    const currentUser = AV.User.current();
    if (currentUser) {
      console.log('用户已登录:', currentUser.get('username'));
      // 如果已登录，可以直接跳转到主页
      // wx.reLaunch({ url: '/pages/homepage/homepage' });
    } else {
      console.log('用户未登录');
      // 用户未登录，跳转到注册页面
      // wx.reLaunch({ url: '/pages/auth-register/auth-register' });
    }
  },

  globalData: {
    userInfo: null,
    AV: AV
  }
})

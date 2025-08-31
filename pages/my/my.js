// pages/my/my.js
const app = getApp();
const AV = require('../../libs/av-core-min.js');
const adapters = require('../../libs/leancloud-adapters-weapp.js');

Page({
  data: {
    profile: {},
    points: 250, // 从LeanCloud获取
    rank: 22, // 从LeanCloud获取
    imgUrl: '/figure/mycredit.png',
    loading: false
  },

  onLoad() {
    // 初始化LeanCloud
    this.initLeanCloud();
  },

  // 初始化LeanCloud
  initLeanCloud() {
    try {
      AV.setAdapters(adapters);
      AV.init({
        appId: 'jgtT3GyCqPeWTIDfNKaNsLyO-gzGzoHsz',
        appKey: 'uyZERsgcLRLRikQXbNXbIieo',
        serverURL: 'https://jgtt3gyc.lc-cn-n1-shared.com'
      });
      console.log('LeanCloud 初始化完成 - my页面');
    } catch (error) {
      console.error('LeanCloud 初始化失败:', error);
    }
  },

  // 从 LeanCloud 拉取用户档案
  async fetchProfile() {
    console.log('开始获取用户档案...');
    this.setData({ loading: true });        //把页面data里面的loading设置为true，显示"加载中"
    try {
      const user = AV.User.current();
      if (!user) {
        console.log('用户未登录，显示默认信息');
        // 如果用户未登录，显示默认信息而不是报错
        this.setData({ 
          profile: { username: '游客' },
          loading: false 
        });
        return;
      }

      // 约定数据库：Class 名为 UserProfile，字段见文末说明
      const UserProfile = AV.Object.extend('UserProfile');
      const query = new AV.Query(UserProfile);
      query.equalTo('user', user);
      const record = await query.first();

      // 若没有档案可自动创建一个空档案
      let profileObj = record;
      if (!record) {
        console.log('创建新的用户档案');
        profileObj = new UserProfile();
        profileObj.set('user', user);
        await profileObj.save();
      }

      const profile = {
        username: user.get('username') || '用户',
        mobile: user.get('mobile') || '',
        avatarUrl: user.get('avatarUrl') || '',
        gender: profileObj.get('gender') || '',
        height: profileObj.get('height') || '',
        age: profileObj.get('age') || '',
        weight: profileObj.get('weight') || '',
        bmi: profileObj.get('bmi') || '', // 后端可存一份，前端也会实时算
        allergen: profileObj.get('allergen') || '',
        disease: profileObj.get('disease') || '',
        taste: profileObj.get('taste') || '',
        carnVeg: profileObj.get('carnVeg') || '',
        dietConcept: profileObj.get('dietConcept') || ''
      };

      this.setData({ profile, loading: false });
      console.log('用户档案加载成功:', profile);
    } catch (err) {
      console.error('用户档案加载失败:', err);
      // 即使失败也显示默认信息
      this.setData({ 
        profile: { username: '用户' },
        loading: false 
      });
      
      // 添加论坛相关导航函数
      this.goToForum = function() {
        wx.navigateTo({
          url: '/pages/forum/forum'
        });
      };

      // 添加收藏相关导航函数
      this.goToFavorites = function() {
        wx.navigateTo({
          url: '/pages/my-favorites/my-favorites'
        });
      };
    }
  },

  // 生命周期函数--监听页面加载 (已移到上面)

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady() {

  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {
    // 返回本页时刷新一次（编辑页返回）
    this.fetchProfile();
  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide() {

  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload() {

  },

  /**
   * 页面相关事件处理函数--监听用户下拉动作
   */
  onPullDownRefresh() {

  },

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom() {

  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage() {

  },

  // 底部导航栏点击事件
  onNavTap(e) {
    const nav = e.currentTarget.dataset.nav;
    console.log('点击导航:', nav);
    
    switch(nav) {
      case 'home':
        // 跳转到主页
        wx.navigateTo({
          url: '/pages/homepage/homepage'
        });
        break;
      case 'agent':
        // 跳转到养生助手
        wx.navigateTo({
          url: '/pages/healthchat/healthchat'
        });
        break;
      case 'community':
        // 跳转到论坛页面
        wx.navigateTo({
          url: '/pages/forum/forum'
        });
        break;
      case 'my':
        // 当前已在我的页面
        wx.showToast({
          title: '当前已在我的页面',
          icon: 'none',
          duration: 1000
        });
        break;
      default:
        console.log('未知的导航项:', nav);
    }
  }
})
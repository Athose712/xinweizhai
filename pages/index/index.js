Page({
  data: {
    userInfo: {
      username: '',
      gender: '男',
      age: '',
      height: '',
      weight: '',
      medicalHistory: ''
    },
    mainProgress: 0,
    formProgress: 0,
    genderOptions: ['男', '女'],
    genderIndex: 0
  },

  handleInputChange(e) {
    const name = e.currentTarget.dataset.name;
    const value = e.detail.value;
    this.setData({
      [`userInfo.${name}`]: value
    }, this.updateProgress);
  },

  handleGenderChange(e) {
    const index = e.detail.value;
    this.setData({
      genderIndex: index,
      'userInfo.gender': this.data.genderOptions[index]
    }, this.updateProgress);
  },

  goNext() {
    // 保存当前页面数据到本地存储
    const storage = wx.getStorageSync('questionnaire_answers') || {};
    storage['index'] = this.data.userInfo;
    wx.setStorageSync('questionnaire_answers', storage);
    
    wx.navigateTo({
      url: '/pages/wenjuan2/wenjuan2'
    });
  },

  updateProgress() {
    const values = Object.values(this.data.userInfo);
    const filled = values.filter(v => String(v).trim() !== '').length;
    const total = values.length;

    const formProgress = (filled / total) * 100;
    let mainProgress = this.data.mainProgress;

    if (filled === total) {
      mainProgress = 100 / 6;
    } else if (mainProgress > 0 && filled < total) {
      mainProgress = 0;
    }

    this.setData({
      formProgress,
      mainProgress
    });
  }
});

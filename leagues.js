// The league manager's money permission.
(function () {
  // The owner, or the manager of the league on screen. A manager may only hand out money.
  window.canGiveMoney = function () {
    if (isAdminUser()) return true;
    const uid = ui.currentUser && ui.currentUser.uid;
    return Boolean(uid && state.managerUid && state.managerUid === uid);
  };

  window.requireMoney = function () {
    if (!canGiveMoney()) return false;
    if (firebaseReady && ui.currentUser && ui.currentUser.isLocal) {
      showToast('אתה במצב מקומי! התנתק והתחבר כדי שהשינוי יסתנכרן לחברים', 'red');
      return false;
    }
    return true;
  };
})();

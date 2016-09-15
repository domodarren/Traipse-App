(function () {
  'use strict';
  var app= angular.module('traipse');

app.controller('FaqCtrl', function($scope, $ionicHistory, $ionicModal, $ionicScrollDelegate, $location) {
  $scope.goBack = function() {
    $ionicHistory.goBack();
  };

  mixpanel.track("FAQ viewed");

  $scope.isIOS = ionic.Platform.isIOS();

  $ionicModal.fromTemplateUrl('templates/modal-privacy.html', {
    scope: $scope,
    animation: 'slide-in-up'
  }).then(function(modal) {
    $scope.privacyModal = modal;
  });

  $scope.openPrivacyModal = function() {
    $scope.privacyModal.show();
    mixpanel.track("privacy policy viewed");
  };
  $scope.closePrivacyModal = function() {
    $scope.privacyModal.hide();
  };

  $scope.scrollTo = function (id) {
    $location.hash(id);
    var delegateHandle = $ionicScrollDelegate.$getByHandle('myContent');
    delegateHandle.anchorScroll(id);
  };
  
});

}());
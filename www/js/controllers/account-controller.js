(function () {
  'use strict';
  var app = angular.module('traipse');

app.controller('AccountCtrl', function(
  $scope, $state, $timeout, $localStorage, $http,
  $ionicPopup, $ionicLoading, $ionicHistory, $ionicModal, $q,
  AccountData, MyData, Constants) {

  $scope.loginData = {};
  $scope.loginView = false;

  mixpanel.track("account view opened");

  // --------------------------------------------------------------------------
  $ionicModal.fromTemplateUrl('templates/modal-terms.html', {
    scope: $scope,
    animation: 'slide-in-up'
  }).then(function(modal) {
    $scope.termsModal = modal;
  });

  $scope.openTermsModal = function() {
    $scope.termsModal.show();
    mixpanel.track("terms viewed");
  };
  $scope.closeTermsModal = function() {
    $scope.termsModal.hide();
  };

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

  // --------------------------------------------------------------------------
  $scope.swapView = function(){
    $scope.loginView = !$scope.loginView;
  };

  // --------------------------------------------------------------------------
  $scope.login = function() {
    // check to see if user has entered their email and password, then send to server
    if ($scope.loginData.email && $scope.loginData.password) {
      $ionicLoading.show({
        template: 'Signing in...'
      });

      AccountData.login($scope.loginData.email, $scope.loginData.password).then(
        function(result) {
          // logged in
          MyData.loadData().then(
            function(result){
              $ionicLoading.hide();

              if ($scope.$storage.redirectTour) {
                $state.go('tour-detail', {tourId: $scope.$storage.redirectTour});
              }
              else if ($scope.$storage.redirectLocation){
                $state.go('location', {locationId: $scope.$storage.redirectLocation});
              }
              else {
                $ionicHistory.goBack();
              }
            },
            function(err){
              $scope.showAlert('Error', 'Unable to load user data, please try again');
            });

        }, 
        function(err) {
          // login failed
          $ionicLoading.hide();
          $scope.showAlert(err.title, err.msg);
        });
    }
    else {
      $scope.showAlert('Incomplete Login', 'Please enter your email and password to proceed');
    }
  };

  $scope.googleLogin = function() {
    $ionicLoading.show({
      template: 'Logging in...'
    });

    window.plugins.googleplus.login(
      {
        webClientId: Constants.googleWebClientId,
        offline: true
      },
      function(user_data) {
        console.log(JSON.stringify(user_data));
        //if login succeeded, submit the data to API for login
        AccountData.googleLogin(user_data).then(
          function(result) {
            MyData.loadData().then(
              function(result){
                $ionicLoading.hide();
  
                if ($scope.$storage.redirectTour) {
                  $state.go('tour-detail', {tourId: $scope.$storage.redirectTour});
                }
                else if ($scope.$storage.redirectLocation){
                  $state.go('location', {locationId: $scope.$storage.redirectLocation});
                }
                else {
                  $ionicHistory.goBack();
                }
              },
              function(err){
                $ionicLoading.hide();
                $scope.showAlert('Error', 'Unable to load g+ user data, please try again');
              });
          },
          function(err) {
            $ionicLoading.hide();
            console.log('error with account data google login');
          }
        );
      },
      function(err) {
        $ionicLoading.hide();
        console.log('error with device google login');
      }
    );
  };

  $scope.facebookLogin = function() {
    facebookConnectPlugin.getLoginStatus(function(success) {
      if(success.status == 'connected') {
        console.log('facebook login succeeded');
        fbLoginSuccess(success);
        /*
        getFacebookProfileInfo(success.authResponse)
        .then(function(profile) {
          user_data = {
            authResponse: success.authResponse,
            userID: profile.id,
            email: profile.email
          };
          AccountData.facebookLogin(success).then(
            function(result) {
              MyData.loadData().then(
                function(result){
                  $ionicLoading.hide();
    
                  if ($scope.$storage.redirectTour) {
                    $state.go('tour-detail', {tourId: $scope.$storage.redirectTour});
                  }
                  else if ($scope.$storage.redirectLocation){
                    $state.go('location', {locationId: $scope.$storage.redirectLocation});
                  }
                  else {
                    $ionicHistory.goBack();
                  }
                },
                function(err){
                  $ionicLoading.hide();
                  $scope.showAlert('Error', 'Unable to load fb user data, please try again');
                });
            },
            function(err) {
              $ionicLoading.hide();
              console.log('error with account data facebook login');
            }
          );
        //});
        */
      } else {
        // need to attempt login
        $ionicLoading.show({
          template: 'Logging in...'
        });
        console.log('fb login status: ');
        console.log(success);
        facebookConnectPlugin.login(['email'], fbLoginSuccess, fbLoginError);
      }
    });
  };

  // aux. fb-related functions
  var getFacebookProfileInfo = function(authResponse) {
    var info = $q.defer();

    facebookConnectPlugin.api('/me?fields=email,name&access_token=' + authResponse.accessToken, null,
      function (response) {
        console.log(response);
        info.resolve(response);
      },
      function (response) {
        console.log(response);
        info.reject(response);
      }
    );
    return info.promise;
  };
  var fbLoginSuccess = function(response) {
    if(!response.authResponse) {
      fbLoginError('no fb authresponse');
      return;
    }

    getFacebookProfileInfo(response.authResponse).then(function(profile) {
      _.extend(response, profile);
      console.log('calling facebooklogin with:');
      console.log(JSON.stringify(response));
      AccountData.facebookLogin(response).then(
        function(result) {
          MyData.loadData().then(
            function(result){
              $ionicLoading.hide();

              if ($scope.$storage.redirectTour) {
                $state.go('tour-detail', {tourId: $scope.$storage.redirectTour});
              }
              else if ($scope.$storage.redirectLocation){
                $state.go('location', {locationId: $scope.$storage.redirectLocation});
              }
              else {
                $ionicHistory.goBack();
              }
            },
            function(err){
              $ionicLoading.hide();
              $scope.showAlert('Error', 'Unable to load fb user data, please try again');
            });
        },
        function(err) {
          $ionicLoading.hide();
          console.log('error with account data facebook login');
        }
      );
    },
    function(fail) {
      console.log('failed to get fb profile info: '+fail);
    });
  };
  var fbLoginError = function(reason) {
    console.log('fb login failure: '+JSON.stringify(reason));
    $ionicLoading.hide();
  };


  // --------------------------------------------------------------------------

  $scope.resetPassword = function(){
    if ($scope.loginData.email == '' || !$scope.loginData.email){
      $scope.showAlert('Enter Email', 'Please enter an email');
    }
    else {
      $http.post(Constants.serverUrl+'api/v1/users/reset_password.json', {email: $scope.loginData.email}).
        success(function(data, status, headers, config) {
          $scope.showAlert('Email sent', data.msg);
        }).
        error(function(data, status, headers, config) {
          if (data) {
            $scope.showAlert('Error', data.msg);
          }
          else {
            $scope.showAlert('Error', "Error resetting password");
          }
        });
    }
  }

  // --------------------------------------------------------------------------
  $scope.register = function() {
    $ionicLoading.show({
      template: 'Registering...'
    });

    // check to see if user has entered their name, email and password, then send to server
    if ($scope.loginData.name && $scope.loginData.email && $scope.loginData.password) {

      // camelcase if there are spaces
      var split = $scope.loginData.name.split(' ');
      for (var i = 0; i < split.length; i++) {
        split[i] = split[i].charAt(0).toUpperCase() + split[i].slice(1);
      }
      $scope.loginData.name = split.join(' ');

      AccountData.register($scope.loginData.name, $scope.loginData.email, $scope.loginData.password).then(
        function(result){
          $ionicLoading.hide();
          $scope.loginData = {};

          if ($scope.$storage.redirectTour) {
            $state.go('tour-detail', {tourId: $scope.$storage.redirectTour});
          }
          else if ($scope.$storage.redirectLocation){
            $state.go('location', {locationId: $scope.$storage.redirectLocation});
          }
          else {
            $ionicHistory.goBack();
          }
        },
        function(err){
          $ionicLoading.hide();
          $scope.showAlert(err.title, err.msg);
        });
    }
    else {
      $scope.showAlert('Incomplete Signup', 'Please enter your name, email, and password to proceed');
    }
  };

  // --------------------------------------------------------------------------
  var doLogout = function(){
    AccountData.logout().then(
      function(){
        MyData.resetData();
        $scope.loginData = {};
        delete $scope.$storage.redirectTour;
        delete $scope.$storage.redirectLocation;
      });

    // disconnect OAuth too
    window.plugins.googleplus.disconnect();
    facebookConnectPlugin.logout();
  };
  $scope.logout = function() {
    // check to see if there is any unsent data
    if (MyData.anyUnsentData()) {
      // A confirm dialog
      var confirmPopup = $ionicPopup.confirm({
        title: 'Offline Data',
        template: 'There is offline data that has not been synced with the server so logging out will result in data loss. Continue?'
      });
      confirmPopup.then(function(res) {
        if(res) {
          doLogout();
        } else {
          console.log('You are not sure');

          MyData.sendUnsentData();
          $scope.showAlert('Data Sync', 'Attempting to sync now, please try logging out later.');
        }
      });
    }
    else {
      doLogout();
    }
  };
  // --------------------------------------------------------------------------


});

}());
